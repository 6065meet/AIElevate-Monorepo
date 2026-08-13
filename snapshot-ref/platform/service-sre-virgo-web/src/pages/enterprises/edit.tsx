import { useOne, useList } from "@refinedev/core";
import { useNavigate, useParams } from "react-router";

import { EnterpriseEditSheet } from "@/components/custom/enterprise-edit-sheet";
import { ListEnterprise } from "./list";

export const EditEnterprise = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const { query } = useOne({
    resource: "customers/enterprises",
    id: id || "",
  });

  // Fetch contact count for read-only display in edit sheet
  const contactsQuery = useList({
    resource: "customers/contacts",
    filters: [{ field: "customer_enterprise_id", operator: "eq", value: id }],
    pagination: { pageSize: 1 },
    queryOptions: { enabled: !!id },
  });

  const contactCount = contactsQuery.result?.total ?? 0;

  return (
    <>
      <ListEnterprise />
      <EnterpriseEditSheet
        open={true}
        onOpenChange={(open) => {
          if (!open) {
            navigate("/enterprises");
          }
        }}
        enterprise={query.data?.data}
        contactCount={contactCount}
      />
    </>
  );
};
