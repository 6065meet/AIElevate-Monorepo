import { useDelete, useTable } from "@refinedev/core";

export const ListUser = () => {
  const {
    result,
    tableQuery: { isLoading },
    currentPage,
    setCurrentPage,
    pageCount,
    sorters,
    setSorters,
    setFilters,
  } = useTable({
    resource: "users",
    pagination: { currentPage: 1, pageSize: 10 },
    sorters: {
      initial: [
        { field: "name", order: "asc" },
        { field: "email", order: "desc" },
      ],
    },
    //filters: { initial: [{ field: "name", operator: "contains", value: "lewis" }] },
  });
  const { mutate } = useDelete();

  const onDelete = async (id: string) => {
    await mutate({
      resource: "users",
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

  const onSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const searchText = formData.get("search") as string;
    const trimmedSearch = searchText?.trim();

    if (trimmedSearch) {
      setFilters(
        [{ field: "name", operator: "contains", value: trimmedSearch }],
        "replace"
      );
    } else {
      setFilters([], "replace");
    }
  };

  if (isLoading) {
    return <div>Loading...</div>;
  }

  return (
    <div>
      <h1>
        {" "}
        -&gt; <a href={`/users/`}>Users</a> | <a href={`/tenants/`}>Tenant</a>
      </h1>
      <a href={`/users/create`}>Create</a>
      <form onSubmit={onSearch}>
        <input id="search" name="search" type="text" placeholder="Search users..." />
        <button type="submit">Search</button>
      </form>
      <table>
        <thead>
          <tr>
            <th onClick={() => onSort("email")}>Email</th>
            <th onClick={() => onSort("status")}>Status</th>
            <th onClick={() => onSort("last_sign_in_at")}>Last Sign In At</th>
            <th onClick={() => onSort("created_at")}>Created At</th>
            <th onClick={() => onSort("updated_at")}>Updated At</th>
            <th>Management</th>
          </tr>
        </thead>
        <tbody>
          {result?.data?.map((user) => (
            <tr key={user.id}>
              <td>{user.email}</td>
              <td>{user.status}</td>
              <td>
                {user.last_sign_in_at
                  ? new Date(user.last_sign_in_at).toLocaleString()
                  : "Never"}
              </td>
              <td>
                {user.created_at ? new Date(user.created_at).toLocaleString() : ""}
              </td>
              <td>
                {user.updated_at ? new Date(user.updated_at).toLocaleString() : ""}
              </td>
              <td>
                <a href={`/users/edit/${user.id}`}>Edit</a>
                {" | "}
                <button onClick={() => onDelete(String(user.id))}>Delete</button>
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
