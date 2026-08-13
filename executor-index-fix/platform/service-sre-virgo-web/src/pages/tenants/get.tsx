import { useOne } from "@refinedev/core";
import { useParams } from "react-router";

export const GetTenant = () => {
  const { id } = useParams();
  const {
    result,
    query: { isLoading },
  } = useOne({ resource: "tenants", id });
  
  if (isLoading) {
    return <div>Loading...</div>;
  }

  return <div>Tenant name: {result?.name}</div>;
};