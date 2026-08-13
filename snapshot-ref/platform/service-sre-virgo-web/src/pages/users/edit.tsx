import { useOne, useList } from "@refinedev/core";
import { useNavigate, useParams } from "react-router";

import { UserFormSheet } from "@/components/custom/user-form-sheet";
import { ListUser } from "./list";

export const EditUser = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const { query } = useOne({
    resource: "users",
    id: id || "",
  });

  // Check if this is the first account (primary admin)
  const firstUserResult = useList({
    resource: "users",
    pagination: {
      pageSize: 1,
    },
    sorters: [
      {
        field: "created_at",
        order: "asc",
      },
    ],
  });

  const isFirstAccount = firstUserResult.query.data?.data?.[0]?.id === id;

  return (
    <>
      <ListUser />
      <UserFormSheet
        open={true}
        onOpenChange={(open) => {
          if (!open) {
            navigate("/users");
          }
        }}
        user={query.data?.data}
        isFirstAccount={isFirstAccount}
      />
    </>
  );
};
