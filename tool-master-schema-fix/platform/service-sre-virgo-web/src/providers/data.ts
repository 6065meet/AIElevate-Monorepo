import type { DataProvider, HttpError } from "@refinedev/core";
import { config } from "../config";

const API_URL_WITH_VERSION = `${config.API_URL}${config.API_VERSION_URL}`;
const handleResponse = async <T = any>(response: Response): Promise<T> => {
  if (response.status < 200 || response.status > 299) {
    const error: HttpError = {
      message: response.statusText || "An error occurred",
      statusCode: response.status,
    };

    try {
      const errorData = await response.json();

      // Handle Pydantic validation error arrays: [{type, loc, msg, input}, ...]
      if (Array.isArray(errorData.detail)) {
        // Extract first error message from validation error array
        const firstError = errorData.detail[0];
        error.message = firstError?.msg || error.message;
      } else if (typeof errorData.detail === "string") {
        error.message = errorData.detail;
      } else {
        error.message = errorData.message || error.message;
      }
    } catch {
      // If response is not JSON, use statusText
    }
    throw error;
  }

  if (response.status === 204 || response.headers.get("content-length") === "0") {
    return {} as T;
  }

  return response.json();
};

export const virgoAPIDataProvider: DataProvider = {
  getOne: async ({ resource, id }) => {
    const response = await fetch(`${API_URL_WITH_VERSION}/${resource}/${id}`, {
      credentials: "include",
    });
    const data = await handleResponse(response);

    return { data };
  },
  update: async ({ resource, id, variables }) => {
    const response = await fetch(`${API_URL_WITH_VERSION}/${resource}/${id}`, {
      method: "PATCH",
      body: JSON.stringify(variables),
      credentials: "include",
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
      `${API_URL_WITH_VERSION}/${resource}?${params.toString()}`,
      { credentials: "include" }
    );
    const responseData = await handleResponse<{
      items: any[];
      total: number;
    }>(response);

    return {
      data: responseData.items || [],
      total: responseData.total || 0,
    };
  },
  getMany: async ({ resource, ids }) => {
    if (!ids || ids.length === 0) {
      return { data: [], total: 0 };
    }

    const params = new URLSearchParams();

    params.append("id", `in:${ids.join(",")}`);

    const response = await fetch(
      `${API_URL_WITH_VERSION}/${resource}?${params.toString()}`,
      { credentials: "include" }
    );
    const responseData = await handleResponse<{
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
      credentials: "include",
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
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
    });

    const data = await handleResponse(response);

    return { data };
  },
  getApiUrl: () => config.API_URL,
  custom: async ({ url, method, headers: customHeaders, payload, query }) => {
    let finalUrl = `${config.API_URL}${url}`;
    if (query && Object.keys(query).length > 0) {
      const params = new URLSearchParams();
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null) continue;
        if (Array.isArray(value)) {
          for (const item of value) params.append(key, String(item));
        } else {
          params.append(key, String(value));
        }
      }
      const qs = params.toString();
      if (qs) finalUrl += `?${qs}`;
    }
    const response = await fetch(finalUrl, {
      method: method.toUpperCase(),
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...customHeaders,
      },
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });

    const data = await handleResponse(response);

    return { data };
  },
};
