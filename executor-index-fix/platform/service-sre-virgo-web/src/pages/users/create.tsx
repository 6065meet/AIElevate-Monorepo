import { useForm } from "@refinedev/core";

export const CreateUser = () => {
    const { onFinish, mutation } = useForm({
        action: "create",
        resource: "users",
    });

    const statuses = ["Active", "Inactive"];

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
            <input type="text" id="name" name="name" />

            <label htmlFor="email">Email</label>
            <textarea id="email" name="email" />

            <label htmlFor="status">Status</label>
            <select id="status" name="status">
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