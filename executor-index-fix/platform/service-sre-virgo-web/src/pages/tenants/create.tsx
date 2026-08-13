import { useForm, useSelect } from "@refinedev/core";

export const CreateTenant = () => {
    const { onFinish, mutation } = useForm({
        action: "create",
        resource: "tenants",
    });

    const types = ["Customer", "Partner", "Internal"];
    const statuses = ["Under Construction", "Active", "Inactive", "Expired"];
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
        optionValue: "id"
    });

    const { options: customerEnterprises } = useSelect({
        resource: "customers/enterprises",
        optionLabel: "name",
        optionValue: "id"
    });

    const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        // Using FormData to get the form values and convert it to an object.
        const data = Object.fromEntries(new FormData(event.currentTarget).entries());
        // Calling onFinish to submit with the data we've collected from the form.
        onFinish({
            ...data,
            platform_id: String(data.platformId),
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
            <input type="text" id="name" name="name" />

            <label htmlFor="platformId">Platform ID</label>
            <textarea id="platformId" name="platformId" />

            <label htmlFor="description">Description</label>
            <textarea id="description" name="description" />

            <label htmlFor="tenantType">Tenant Type</label>
            <select id="tenantType" name="tenantType">
                {types?.map((type) => (
                    <option key={type} value={type}>
                        {type}
                    </option>
                ))}
            </select>

            <label htmlFor="status">Status</label>
            <select id="status" name="status">
                {statuses?.map((status) => (
                    <option key={status} value={status}>
                        {status}
                    </option>
                ))}
            </select>

            <label htmlFor="expirationDate">Expiration Date</label>
            <input type="date" id="expirationDate" name="expirationDate" />

            <label htmlFor="salesforceOpportunity">Salesforce Opportunity</label>
            <input type="text" id="salesforceOpportunity" name="salesforceOpportunity" />

            <label htmlFor="environment">Environment</label>
            <select id="environment" name="environment">
                {environments?.map((environment) => (
                    <option key={environment} value={environment}>
                        {environment}
                    </option>
                ))}
            </select>

            <label htmlFor="enterprise">Enterprise</label>
            <select id="enterprise" name="enterprise">
                {customerEnterprises?.map((enterprise) => (
                    <option key={enterprise.value} value={enterprise.value}>
                        {enterprise.label}
                    </option>
                ))}
            </select>

            <label htmlFor="ailevateOwner">Ailevate Owner</label>
            <select id="ailevateOwner" name="ailevateOwner">
                {users?.map((user) => (
                    <option key={user.value} value={user.value}>
                        {user.label}
                    </option>
                ))}
            </select>

            <label htmlFor="customerContact">Customer Contact</label>
            <select id="customerContact" name="customerContact">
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