'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Avatar, AvatarFallback, AvatarImage } from '@fluxery/design-system/components/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@fluxery/design-system/components/dropdown-menu';
import { LogOutIcon } from 'lucide-react';

import { signOut, useSession } from '@/lib/auth-client';

const getUserInitials = (name: string) => {
  return name
    .toUpperCase()
    .split(' ')
    .map((n) => n[0])
    .join('');
};

const UserLabel = ({ user }: { user: Awaited<ReturnType<typeof useSession>> }) => {
  const { data: userData } = user;
  return (
    <Avatar className="h-8 w-8 rounded-none grayscale after:rounded-none">
      <AvatarImage
        alt={userData?.user.name}
        className="rounded-none"
        src={userData?.user.image ?? ''}
      />
      <AvatarFallback className="rounded-none">
        {getUserInitials(userData?.user.name ?? '')}
      </AvatarFallback>
    </Avatar>
  );
};

const UserButton = () => {
  const user = useSession();
  const { data: userData } = user;
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <UserLabel user={user} />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-(--radix-dropdown-menu-trigger-width) min-w-56"
        side="bottom"
        sideOffset={4}
      >
        <Link href="/account">
          <DropdownMenuLabel className="p-0 font-normal">
            <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
              <UserLabel user={user} />
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{userData?.user.name}</span>
                <span className="text-muted-foreground truncate text-xs">
                  {userData?.user.email}
                </span>
              </div>
            </div>
          </DropdownMenuLabel>
        </Link>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() =>
            signOut().then(() => {
              router.refresh();
              return true;
            })
          }
        >
          <LogOutIcon />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default UserButton;
