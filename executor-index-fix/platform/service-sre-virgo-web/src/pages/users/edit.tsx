import { useForm, useSelect } from "@refinedev/core";
import { useParams } from "react-router";

export const EditUser = () => {
    const { id } = useParams();
    const { onFinish, mutation, query } = useForm({
        action: "edit",
        resource: "users",
        id,
        redirect: "list",
    });

    const record = query?.data?.data;
    const statuses = ["Active", "Inactive"];

    if (query?.isLoading) {
        return <div>Loading...</div>;
    }

    const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        // Using FormData to get the form values and convert it to an object.
        const data = Object.fromEntries(new FormData(event.currentTarget).entries());
        // Calling onFinish to submit with the data we've collected from the form.
        onFinish({
            ...data
        });
    };

    return (
        <form onSubmit={onSubmit}>
            <label htmlFor="name">Name</label>
            <input type="text" id="name" name="name" defaultValue={record?.name} />

            <label htmlFor="email">Email</label>
            <textarea id="email" name="email" defaultValue={record?.email} />

            <label htmlFor="status">Status</label>
            <select id="status" name="status" defaultValue={record?.status}>
                {statuses?.map((status) => (
                    <option key={status} value={status}>
                        {status}
                    </option>
                ))}
            </select>

            {mutation.isSuccess && <span>successfully submitted!</span>}
            <button type="submit">Submit</button>
        </form>
    );
};