import React from "react";
import { useGetIdentity, useLogout } from "@refinedev/core";

export const Header = () => {
  const { mutate: logout, isPending } = useLogout();
  const { data: identity } = useGetIdentity();

  return (
    <>
      <h2>
        <span>Welcome, </span>
        <span>{identity?.email ?? ""}</span>
      </h2>
      <button
        type="button"
        onClick={() => logout({ redirectPath: "/" })}
        disabled={isPending}
      >
        {isPending ? "Logging out..." : "Logout"}
      </button>
    </>
  );
};
