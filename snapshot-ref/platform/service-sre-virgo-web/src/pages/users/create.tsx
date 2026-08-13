import { useNavigate } from "react-router";

import { UserFormSheet } from "@/components/custom/user-form-sheet";
import { ListUser } from "./list";

export const CreateUser = () => {
  const navigate = useNavigate();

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
      />
    </>
  );
};
