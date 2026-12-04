import { Types } from 'mongoose';
import { Family, makeInviteCode, type IFamily, type FamilyRole } from '../models/Family.js';
import { User, type IUser } from '../models/User.js';

export async function ensureFamily(user: IUser & { _id: Types.ObjectId }): Promise<IFamily> {
  if (user.familyId) {
    const existing = await Family.findById(user.familyId);
    if (existing) return existing;
  }

  const firstName = user.name.trim().split(/\s+/)[0] || 'My';
  let inviteCode = makeInviteCode();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const clash = await Family.findOne({ inviteCode });
    if (!clash) break;
    inviteCode = makeInviteCode();
  }

  const family = await Family.create({
    name: `${firstName}'s family`,
    owner: user._id,
    inviteCode,
    members: [{ user: user._id, role: 'Owner' as FamilyRole, joinedAt: new Date() }],
  });

  user.familyId = family._id;
  await user.save();
  return family;
}

export async function requireFamily(user: IUser & { _id: Types.ObjectId }) {
  return ensureFamily(user);
}

export async function familyMembers(family: IFamily) {
  const ids = family.members.map((member) => member.user);
  const users = await User.find({ _id: { $in: ids } }).select('name email');
  const byId = new Map(users.map((user) => [String(user._id), user]));

  return family.members.map((member) => {
    const user = byId.get(String(member.user));
    const name = user?.name ?? 'Family member';
    return {
      id: String(member.user),
      name,
      email: user?.email ?? '',
      role: member.role,
      joinedAt: member.joinedAt,
      initials: initialsOf(name),
    };
  });
}

export function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
