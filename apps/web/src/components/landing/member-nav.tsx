import { Button } from "@skateshop/ui/components/button";
import { cn } from "@skateshop/ui/lib/utils";
import { User } from "lucide-react";
import Link from "next/link";

import { getCognitoMember } from "@/lib/cognito";

import { headerButtonClassName, lightPillClassName } from "./landing-header";

export async function MemberNav() {
  const member = await getCognitoMember();

  if (member) {
    return (
      <Button
        variant="outline"
        size="sm"
        className={cn(headerButtonClassName, lightPillClassName)}
        render={<Link href="/member/orders" />}
      >
        <User className="size-3.5" />
        My Orders
      </Button>
    );
  }

  return (
    <Button
      variant="outline"
      size="sm"
      className={cn(headerButtonClassName, lightPillClassName)}
      render={<Link href="/member/sign-in" />}
    >
      Sign in
    </Button>
  );
}
