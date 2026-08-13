import { useDelete, useMany, useTable } from "@refinedev/core";

export const ListTenant = () => {
  const {
    result: tenantResult,
    tableQuery: { isLoading: tenantLoading },
    currentPage,
    setCurrentPage,
    pageCount,
    sorters,
    setSorters,
  } = useTable({
    resource: "tenants",
    pagination: { currentPage: 1, pageSize: 10 },
    sorters: { initial: [{ field: "name", order: "asc" }] },
    filters: { initial: [{ field: "name", operator: "contains", value: "e" }] },
  });
  const { mutate } = useDelete();

  const onDelete = async (id: string) => {
    await mutate({
      resource: "tenants",
      id: id,
    });
  };
  const onPrevious = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1);
    }
  };
  const onNext = () => {
    if (currentPage < pageCount) {
      setCurrentPage(currentPage + 1);
    }
  };
  const onPage = (page: number) => {
    setCurrentPage(page);
  };
  const getSorter = (field: string) => {
    const sorter = sorters?.find((sorter) => sorter.field === field);
    if (sorter) {
      return sorter.order;
    }
  };
  const onSort = (field: string) => {
    const sorter = getSorter(field);
    setSorters(
      sorter === "desc"
        ? []
        : [
            {
              field,
              order: sorter === "asc" ? "desc" : "asc",
            },
          ]
    );
  };

  const {
    result: { data: usersResult },
    query: { isLoading: usersLoading },
  } = useMany({
    resource: "users",
    ids: tenantResult.data?.map((tenant) => tenant.virgo_user_owner_user_id),
    queryOptions: { enabled: tenantResult.data?.length > 0 },
  });

  const {
    result: { data: customerContactsResult },
    query: { isLoading: customerContactsLoading },
  } = useMany({
    resource: "customers/contacts",
    ids: tenantResult.data?.map(
      (tenant) => tenant.customer_contact_tenant_admin_contact_id
    ),
    queryOptions: { enabled: tenantResult.data?.length > 0 },
  });

  const {
    result: { data: customerEnterprisesResult },
    query: { isLoading: customerEnterprisesLoading },
  } = useMany({
    resource: "customers/enterprises",
    ids: tenantResult.data?.map((tenant) => tenant.enterprise_id),
    queryOptions: { enabled: tenantResult.data?.length > 0 },
  });

  const isLoading =
    tenantLoading ||
    usersLoading ||
    customerContactsLoading ||
    customerEnterprisesLoading;
  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      <h1>
        {" "}
        <a href={`/users/`}>Users</a> | -&gt; <a href={`/tenants/`}>Tenant</a>
      </h1>
      <a href={`/tenants/create`}>Create</a>
      <table>
        <thead>
          <tr>
            <th onClick={() => onSort("id")}>Name</th>
            <th onClick={() => onSort("platform_id")}>Platform ID</th>
            <th onClick={() => onSort("platform_dns")}>Platform DNS</th>
            <th onClick={() => onSort("description")}>Description</th>
            <th onClick={() => onSort("tenant_type")}>Tenant Type</th>
            <th onClick={() => onSort("status")}>Status</th>
            <th onClick={() => onSort("expiration_date")}>Expiration Date</th>
            <th onClick={() => onSort("salesforce_opportunity")}>
              Salesforce Opportunity
            </th>
            <th onClick={() => onSort("environment")}>Environment</th>
            <th onClick={() => onSort("virgo_user_owner_user_id")}>Ailevate Owner</th>
            <th onClick={() => onSort("enterprise_id")}>Customer Enterprise</th>
            <th onClick={() => onSort("customer_contact_tenant_admin_contact_id")}>
              Customer Contact
            </th>
            <th onClick={() => onSort("created_at")}>Created At</th>
            <th onClick={() => onSort("updated_at")}>Updated At</th>
            <th>Management</th>
          </tr>
        </thead>
        <tbody>
          {tenantResult?.data?.map((tenant) => (
            <tr key={tenant.id}>
              <td>{tenant.name}</td>
              <td>{tenant.platform_id}</td>
              <td>{tenant.platform_dns}</td>
              <td>{tenant.description}</td>
              <td>{tenant.tenant_type}</td>
              <td>{tenant.status}</td>
              <td>{tenant.expiration_date}</td>
              <td>{tenant.salesforce_opportunity}</td>
              <td>{tenant.environment}</td>
              <td>
                {usersResult?.find((u) => u.id === tenant.virgo_user_owner_user_id)
                  ?.name || tenant.virgo_user_owner_user_id}
              </td>
              <td>
                {customerEnterprisesResult?.find((e) => e.id === tenant.enterprise_id)
                  ?.name || tenant.enterprise_id}
              </td>
              <td>
                {customerContactsResult?.find(
                  (c) => c.id === tenant.customer_contact_tenant_admin_contact_id
                )?.email || tenant.customer_contact_tenant_admin_contact_id}
              </td>
              <td>
                {tenant.created_at ? new Date(tenant.created_at).toLocaleString() : ""}
              </td>
              <td>
                {tenant.updated_at ? new Date(tenant.updated_at).toLocaleString() : ""}
              </td>
              <td>
                <a href={`/tenants/edit/${tenant.id}`}>Edit</a>
                {" | "}
                <button onClick={() => onDelete(String(tenant.id))}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="pagination">
        <button type="button" onClick={onPrevious}>
          {"<"}
        </button>
        <div>
          {currentPage - 1 > 0 && (
            <span onClick={() => onPage(currentPage - 1)}>{currentPage - 1}</span>
          )}
          <span className="currentPage">{currentPage}</span>
          {currentPage + 1 <= pageCount && (
            <span onClick={() => onPage(currentPage + 1)}>{currentPage + 1}</span>
          )}
        </div>
        <button type="button" onClick={onNext}>
          {">"}
        </button>
      </div>
    </div>
  );
};
