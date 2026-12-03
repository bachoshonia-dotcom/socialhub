import { PrismaClient } from "@prisma/client";

function createClient() {
  return new PrismaClient().$extends({
    result: {
      // users.first_name + users.last_name → computed `name` (works in nested selects too)
      user: {
        name: {
          needs: { firstName: true, lastName: true },
          compute: (u) => `${u.firstName} ${u.lastName}`.trim(),
        },
      },
    },
  });
}

type Client = ReturnType<typeof createClient>;
const globalForPrisma = globalThis as unknown as { prisma?: Client };
export const prisma = globalForPrisma.prisma ?? createClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
