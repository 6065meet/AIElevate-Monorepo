import { useForm, useSelect } from "@refinedev/core";
import { useParams } from "react-router";

export const EditTenant = () => {
  const { id } = useParams();
  const { onFinish, mutation, query } = useForm({
    action: "edit",
    resource: "tenants",
    id,
  });

  const record = query?.data?.data;
  const types = ["Customer", "Partner", "Internal"];
  const statuses = [
    "Requested",
    "Under Construction",
    "Active",
    "Inactive",
    "Expired",
    "Deleted",
    "Under Maintenance",
  ];
  const environments = ["Production", "Development", "Testing", "Staging"];

  const { options: users } = useSelect({
    resource: "users",
    optionLabel: "name",
    optionValue: "id",
    pagination: { pageSize: 50 },
  });

  const { options: customerContacts } = useSelect({
    resource: "customers/contacts",
    optionLabel: "email",
    optionValue: "id",
  });

  const { options: customerEnterprises } = useSelect({
    resource: "customers/enterprises",
    optionLabel: "name",
    optionValue: "id",
  });

  if (query?.isLoading) {
    return <div>Loading...</div>;
  }

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Using FormData to get the form values and convert it to an object.
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    // Calling onFinish to submit with the data we've collected from the form.
    onFinish({
      ...data,
      platform_id: String(data.platformId),
      platform_dns: data.platformDns ? String(data.platformDns) : null,
      tenant_type: String(data.tenantType),
      salesforce_opportunity: String(data.salesforceOpportunity),
      environment: String(data.environment),
      enterprise_id: String(data.enterprise),
      virgo_user_owner_user_id: String(data.ailevateOwner),
      customer_contact_tenant_admin_contact_id: String(data.customerContact),
      expiration_date: new Date(String(data.expirationDate)).toISOString(),
    });
  };

  return (
    <form onSubmit={onSubmit}>
      <label htmlFor="name">Name</label>
      <input type="text" id="name" name="name" defaultValue={record?.name} />

      <label htmlFor="platformId">Platform ID</label>
      <textarea id="platformId" name="platformId" defaultValue={record?.platform_id} />

      <label htmlFor="platformDns">Platform DNS</label>
      <textarea
        id="platformDns"
        name="platformDns"
        defaultValue={record?.platform_dns}
      />

      <label htmlFor="description">Description</label>
      <textarea
        id="description"
        name="description"
        defaultValue={record?.description}
      />

      <label htmlFor="tenantType">Tenant Type</label>
      <select id="tenantType" name="tenantType" defaultValue={record?.tenant_type}>
        {types?.map((type) => (
          <option key={type} value={type}>
            {type}
          </option>
        ))}
      </select>

      <label htmlFor="status">Status</label>
      <select id="status" name="status" defaultValue={record?.status}>
        {statuses?.map((status) => (
          <option key={status} value={status}>
            {status}
          </option>
        ))}
      </select>

      <label htmlFor="expirationDate">Expiration Date</label>
      <input
        type="date"
        id="expirationDate"
        name="expirationDate"
        defaultValue={record?.expiration_date?.split("T")[0]}
      />

      <label htmlFor="salesforceOpportunity">Salesforce Opportunity</label>
      <input
        type="text"
        id="salesforceOpportunity"
        name="salesforceOpportunity"
        defaultValue={record?.salesforce_opportunity}
      />

      <label htmlFor="environment">Environment</label>
      <select id="environment" name="environment" defaultValue={record?.environment}>
        {environments?.map((environment) => (
          <option key={environment} value={environment}>
            {environment}
          </option>
        ))}
      </select>

      <label htmlFor="enterprise">Enterprise</label>
      <select id="enterprise" name="enterprise" defaultValue={record?.enterprise_id}>
        {customerEnterprises?.map((enterprise) => (
          <option key={enterprise.value} value={enterprise.value}>
            {enterprise.label}
          </option>
        ))}
      </select>

      <label htmlFor="ailevateOwner">Ailevate Owner</label>
      <select
        id="ailevateOwner"
        name="ailevateOwner"
        defaultValue={record?.virgo_user_owner_user_id}
      >
        {users?.map((user) => (
          <option key={user.value} value={user.value}>
            {user.label}
          </option>
        ))}
      </select>

      <label htmlFor="customerContact">Customer Contact</label>
      <select
        id="customerContact"
        name="customerContact"
        defaultValue={record?.customer_contact_tenant_admin_contact_id}
      >
        {customerContacts?.map((contact) => (
          <option key={contact.value} value={contact.value}>
            {contact.label}
          </option>
        ))}
      </select>

      {mutation.isSuccess && <span>successfully submitted!</span>}
      <button type="submit">Submit</button>
    </form>
  );
};
