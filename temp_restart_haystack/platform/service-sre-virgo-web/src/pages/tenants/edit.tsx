import { useOne } from "@refinedev/core";
import { useNavigate, useParams } from "react-router";

import { TenantFormSheet } from "@/components/custom/tenant-form-sheet";
import { ListTenant } from "./list";

export const EditTenant = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const { query } = useOne({
    resource: "tenants",
    id: id || "",
  });

  return (
    <>
      <ListTenant />
      <TenantFormSheet
        open={true}
        onOpenChange={(open) => {
          if (!open) {
            navigate("/tenants");
          }
        }}
        tenant={query.data?.data}
      />
    </>
  );
};
