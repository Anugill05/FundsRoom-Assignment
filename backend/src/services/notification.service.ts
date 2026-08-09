import { NotificationType, Role } from '@prisma/client';
import { prisma } from '../config/prisma';

interface NotifyRolesInput {
  roles: Role[];
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
}

/**
 * Fans a single event out to every active user in the given roles. ADMIN
 * always receives operational notifications so nothing meaningful is missed.
 */
export async function notifyRoles({ roles, type, title, message, link }: NotifyRolesInput) {
  const targetRoles = Array.from(new Set([...roles, Role.ADMIN]));
  const users = await prisma.user.findMany({
    where: { role: { in: targetRoles }, isActive: true },
    select: { id: true },
  });

  if (users.length === 0) return;

  await prisma.notification.createMany({
    data: users.map((u) => ({
      userId: u.id,
      type,
      title,
      message,
      link,
    })),
  });
}

export async function notifyUser(userId: string, input: Omit<NotifyRolesInput, 'roles'>) {
  await prisma.notification.create({
    data: { userId, type: input.type, title: input.title, message: input.message, link: input.link },
  });
}
