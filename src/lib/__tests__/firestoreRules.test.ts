import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

const rulesPath = resolve(process.cwd(), 'firestore.rules');
const rulesContent = readFileSync(rulesPath, 'utf8');

const extractBlock = (source: string, headerPattern: RegExp): string => {
  const match = headerPattern.exec(source);
  if (!match || match.index === undefined) {
    return '';
  }
  const start = source.indexOf('{', match.index + match[0].length);
  if (start === -1) return '';

  let depth = 0;
  for (let i = start; i < source.length; i++) {
    const ch = source[i];
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return source.slice(match.index, i + 1);
      }
    }
  }
  return '';
};

describe('firestore.rules — validação estática de segurança (SPEC-0007 R-02)', () => {
  it('mantém regra global default-deny (allow read, write: if false)', () => {
    const defaultDeny = extractBlock(rulesContent, /match \/\{document=\*\*\}/);
    expect(defaultDeny).toContain('allow read, write: if false;');
  });

  it('isola privateUsers/{userId} exclusivamente para o proprietário e manageUsers', () => {
    const privateUsersBlock = extractBlock(rulesContent, /match \/privateUsers\/\{userId\}/);
    expect(privateUsersBlock).not.toBe('');
    expect(privateUsersBlock).toContain('allow read: if isOwner(userId) || has(\'manageUsers\');');
    expect(privateUsersBlock).not.toContain('allow read: if true');
    expect(privateUsersBlock).not.toContain('manageBadges');
    expect(privateUsersBlock).toContain('isOwner(userId)');
    expect(privateUsersBlock).toContain('!isBannedUser(userId)');
    expect(privateUsersBlock).toContain('isValidPrivateUserCreate(userId)');
    expect(privateUsersBlock).toContain('allow update: if has(\'manageUsers\');');
    expect(privateUsersBlock).toContain('allow delete: if has(\'manageUsers\');');
  });

  it('protege userHandles/{handle} com reserva atômica, get autenticado, list restrito e delete seguro', () => {
    const handlesBlock = extractBlock(rulesContent, /match \/userHandles\/\{handle\}/);
    expect(handlesBlock).not.toBe('');
    expect(handlesBlock).toContain('allow get: if isSignedIn();');
    expect(handlesBlock).toContain('allow list: if has(\'manageUsers\');');
    expect(handlesBlock).toContain('!isBannedUser(request.auth.uid)');
    expect(handlesBlock).toContain('isValidHandleString(handle)');
    expect(handlesBlock).toContain('request.resource.data.uid == request.auth.uid');
    expect(handlesBlock).toContain('allow update: if has(\'manageUsers\');');
    expect(handlesBlock).toContain('resource.data.uid == request.auth.uid');
  });

  it('aplica endurecimento final (Etapa 3) proibindo incondicionalmente email, displayName e hasRedefinedHandle em users/{userId}', () => {
    const createFn = extractBlock(rulesContent, /function isValidUserCreate\(userId\)/);
    expect(createFn).toContain("!('email' in d)");
    expect(createFn).toContain("!('displayName' in d)");
    expect(createFn).toContain("!('hasRedefinedHandle' in d)");
    expect(createFn).toContain("d.get('handleChangeCount', 0) == 0");

    const stage3Fn = extractBlock(
      rulesContent,
      /function hasNoPersonalFieldsInUsers\(\)/
    );
    expect(stage3Fn).toContain("!('email' in request.resource.data)");
    expect(stage3Fn).toContain("!('displayName' in request.resource.data)");

    const profileUpdateFn = extractBlock(rulesContent, /function onlyTouchesProfileFields\(\)/);
    expect(profileUpdateFn).toContain('hasNoPersonalFieldsInUsers()');
    expect(profileUpdateFn).toContain("!('hasRedefinedHandle' in d)");
    expect(profileUpdateFn).not.toContain("'email'");
    expect(profileUpdateFn).not.toContain("'displayName'");

    const usersBlock = extractBlock(rulesContent, /match \/users\/\{userId\}/);
    expect(usersBlock).toContain('isValidUserCreate(userId)');
    expect(usersBlock).toContain('onlyTouchesProfileFields()');
    expect(usersBlock).toContain('hasNoPersonalFieldsInUsers()');
    expect(usersBlock).toContain('!isBannedUser(userId)');
  });

  it('impõe invariantes de handleChangeCount (0->1->2, bloqueio da 3ª troca e sem reset pelo proprietário)', () => {
    const handleTransitionFn = extractBlock(
      rulesContent,
      /function isValidOwnerHandleTransition\(changed\)/
    );
    expect(handleTransitionFn).not.toBe('');
    // Initial definition keeps count unchanged
    expect(handleTransitionFn).toContain('(oldHandle == null || oldHandle == \'\')');
    expect(handleTransitionFn).toContain('newCount == oldCount');
    // Personal changes strictly require oldCount < 2 and exact +1 increment up to <= 2
    expect(handleTransitionFn).toContain('oldCount < 2');
    expect(handleTransitionFn).toContain('d.handleChangeCount == oldCount + 1');
    expect(handleTransitionFn).toContain('d.handleChangeCount <= 2');
    // No owner decrement/reset when handle is unchanged
    expect(handleTransitionFn).toContain("!changed.hasAny(['handleChangeCount'])");
  });

  it('exige !isBannedUser e hasValidHandle nas escritas das coleções do fórum', () => {
    const threadsBlock = extractBlock(rulesContent, /match \/threads\/\{threadId\}/);
    expect(threadsBlock).toContain('!isBannedUser(request.auth.uid)');
    expect(threadsBlock).toContain('hasValidHandle(request.auth.uid)');

    const commentsBlock = extractBlock(threadsBlock, /match \/comments\/\{commentId\}/);
    expect(commentsBlock).toContain('!isBannedUser(request.auth.uid)');
    expect(commentsBlock).toContain('hasValidHandle(request.auth.uid)');

    const revisionsBlock = extractBlock(threadsBlock, /match \/revisions\/\{revisionId\}/);
    expect(revisionsBlock).toContain('!isBannedUser(request.auth.uid)');
    expect(revisionsBlock).toContain('hasValidHandle(request.auth.uid)');
    expect(revisionsBlock).toContain('allow update, delete: if false;');

    const reactionsBlock = extractBlock(rulesContent, /match \/forumReactions\/\{docId\}/);
    expect(reactionsBlock).toContain('!isBannedUser(request.auth.uid)');
    expect(reactionsBlock).toContain('hasValidHandle(request.auth.uid)');

    const reportsBlock = extractBlock(rulesContent, /match \/forumReports\/\{reportId\}/);
    expect(reportsBlock).toContain('!isBannedUser(request.auth.uid)');
    expect(reportsBlock).toContain('hasValidHandle(request.auth.uid)');
  });

  it('mantém autorização do proprietário baseada em request.auth.token.email e nunca em privateUsers', () => {
    const ownerFn = extractBlock(rulesContent, /function isVerifiedOwnerEmail\(\)/);
    expect(ownerFn).toContain('request.auth.token.email_verified == true');
    expect(ownerFn).toContain('request.auth.token.email ==');
    expect(ownerFn).not.toContain('privateUsers');

    const hasFn = extractBlock(rulesContent, /function has\(perm\)/);
    expect(hasFn).toContain('!isBannedUser(request.auth.uid)');
    expect(hasFn).toContain('effectivePermissions');
    expect(hasFn).not.toContain('privateUsers');
  });
});
