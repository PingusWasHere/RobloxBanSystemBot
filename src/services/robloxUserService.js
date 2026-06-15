import { NotFoundError, ValidationError } from '../utils/errors.js';
import { normalizeRobloxUserId } from '../utils/roblox.js';

const USERS_API = 'https://users.roblox.com';
const THUMBNAILS_API = 'https://thumbnails.roblox.com';

export class RobloxUserService {
  constructor({ api, usersRepository }) {
    this.api = api;
    this.usersRepository = usersRepository;
  }

  async resolve(input) {
    const query = String(input).trim();
    if (!query) throw new ValidationError('A Roblox user is required.');

    let basicUser;
    if (/^\d+$/.test(query)) {
      basicUser = await this.getById(normalizeRobloxUserId(query));
    } else {
      basicUser = await this.resolveByName(query);
    }

    const avatarUrl = await this.getAvatarUrl(basicUser.id);
    return this.usersRepository.upsert({ ...basicUser, avatarUrl });
  }

  async resolveByName(query) {
    const exact = await this.api.request(`${USERS_API}/v1/usernames/users`, {
      method: 'POST',
      body: { usernames: [query], excludeBannedUsers: false },
      retrySafe: true,
    });
    const exactUser = exact?.data?.[0];
    if (exactUser) return this.getById(exactUser.id);

    const searchUrl = new URL(`${USERS_API}/v1/users/search`);
    searchUrl.searchParams.set('keyword', query);
    searchUrl.searchParams.set('limit', '10');
    const search = await this.api.request(searchUrl);
    const matches = (search?.data ?? []).filter(
      (user) =>
        user.name?.toLowerCase() === query.toLowerCase() ||
        user.displayName?.toLowerCase() === query.toLowerCase(),
    );
    if (matches.length === 0) throw new NotFoundError('Roblox user not found.');
    if (matches.length > 1) {
      throw new ValidationError(
        'This display name matches multiple accounts. Use the username or Roblox user ID.',
      );
    }
    return this.getById(matches[0].id);
  }

  async getById(userId) {
    const user = await this.api.request(`${USERS_API}/v1/users/${normalizeRobloxUserId(userId)}`);
    if (!user?.id) throw new NotFoundError('Roblox user not found.');
    return {
      id: String(user.id),
      username: user.name,
      displayName: user.displayName,
      createdAt: user.created ?? null,
      description: user.description ?? '',
      isBanned: Boolean(user.isBanned),
    };
  }

  async getAvatarUrl(userId) {
    const url = new URL(`${THUMBNAILS_API}/v1/users/avatar-headshot`);
    url.searchParams.set('userIds', String(userId));
    url.searchParams.set('size', '150x150');
    url.searchParams.set('format', 'Png');
    url.searchParams.set('isCircular', 'false');
    const response = await this.api.request(url);
    return response?.data?.[0]?.imageUrl ?? null;
  }
}
