import { useNavigate } from "react-router";

import { EnterpriseCreateSheet } from "@/components/custom/enterprise-create-sheet";
import { ListEnterprise } from "./list";

export const CreateEnterprise = () => {
  const navigate = useNavigate();

  return (
    <>
      <ListEnterprise />
      <EnterpriseCreateSheet
        open={true}
        onOpenChange={(open) => {
          if (!open) {
            navigate("/enterprises");
          }
        }}
      />
    </>
  );
};
