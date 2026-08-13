import type { DataProvider, HttpError } from "@refinedev/core";
import { config } from "../config";

const API_URL_WITH_VERSION = `${config.API_URL}${config.API_VERSION_URL}`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const handleResponse = async <T = any>(response: Response): Promise<T> => {
  if (response.status < 200 || response.status > 299) {
    const error: HttpError = {
      message: response.statusText || "An error occurred",
      statusCode: response.status,
    };

    try {
      const errorData = await response.json();
      error.message = errorData.detail || errorData.message || error.message;
    } catch {
      // If response is not JSON, use statusText
    }
    throw error;
  }

  return response.json();
};

export const virgoAPIDataProvider: DataProvider = {
  getOne: async ({ resource, id }) => {
    const response = await fetch(`${API_URL_WITH_VERSION}/${resource}/${id}`);
    const data = await handleResponse(response);

    return { data };
  },
  update: async ({ resource, id, variables }) => {
    const response = await fetch(`${API_URL_WITH_VERSION}/${resource}/${id}`, {
      method: "PATCH",
      body: JSON.stringify(variables),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const data = await handleResponse(response);

    return { data };
  },
  getList: async ({ resource, pagination, filters, sorters }) => {
    const params = new URLSearchParams();

    if (pagination) {
      params.append("page", String(pagination.currentPage));
      params.append("page_size", String(pagination.pageSize));
    }
    if (sorters && sorters.length > 0) {
      params.append("sort_by", sorters.map((sorter) => sorter.field).join(","));
      params.append("sort_order", sorters.map((sorter) => sorter.order).join(","));
    }
    if (filters && filters.length > 0) {
      const validOperators = ["eq", "ne", "gt", "gte", "lt", "lte", "contains", "in"];
      filters.forEach((filter) => {
        if ("field" in filter && validOperators.includes(filter.operator)) {
          params.append(filter.field, `${filter.operator}:${filter.value}`);
        }
      });
    }

    const response = await fetch(
      `${API_URL_WITH_VERSION}/${resource}?${params.toString()}`
    );
    const responseData = await handleResponse<{
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      items: any[];
      total: number;
    }>(response);

    return {
      data: responseData.items || [],
      total: responseData.total || 0,
    };
  },
  getMany: async ({ resource, ids }) => {
    const params = new URLSearchParams();

    params.append("id", `in:${ids.join(",")}`);

    const response = await fetch(
      `${API_URL_WITH_VERSION}/${resource}?${params.toString()}`
    );
    const responseData = await handleResponse<{
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      items: any[];
      total: number;
    }>(response);

    return {
      data: responseData.items || [],
      total: responseData.total || 0,
    };
  },
  create: async ({ resource, variables }) => {
    const response = await fetch(`${API_URL_WITH_VERSION}/${resource}`, {
      method: "POST",
      body: JSON.stringify(variables),
      headers: {
        "Content-Type": "application/json",
      },
    });

    const data = await handleResponse(response);

    return { data };
  },
  deleteOne: async ({ resource, id }) => {
    const response = await fetch(`${API_URL_WITH_VERSION}/${resource}/${id}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
      },
    });

    const data = await handleResponse(response);

    return { data };
  },
  getApiUrl: () => config.API_URL,
  // Optional methods:
  // createMany: () => { /* ... */ },
  // deleteMany: () => { /* ... */ },
  // updateMany: () => { /* ... */ },
  // custom: () => { /* ... */ },
};
