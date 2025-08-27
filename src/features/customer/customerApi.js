// src/features/auth/customerApi.js
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

export const customerApi = createApi({
  reducerPath: 'customerApi',
  baseQuery: fetchBaseQuery({
    baseUrl: 'https://chatcrmapi.onrender.com/api/v1/customer',
    prepareHeaders: (headers) => {
      const token = localStorage.getItem('token');
      if (token) headers.set('Authorization', `Bearer ${token}`);
      return headers;
    },
  }),
  endpoints: (builder) => ({
     registerUser: builder.mutation({
      query: (userData) => ({
        url: '/sign-up',
        method: 'POST',
        body: userData,
      }),
    }),
    loginCustomer: builder.mutation({
      query: (data) => ({
        url: '/login',
        method: 'POST',
        body: data,
      }),
    }),
    getProfile: builder.query({
      query: () => '/profile',
    }),
    getAllCustomer: builder.query({
      query: () => '',
    }),
    getSingleCustomer: builder.query({
      query: (id) => `/${id}`,
    }),
  }),
});

// Export hooks
export const {
  useRegisterUserMutation,
  useLoginCustomerMutation,
  useGetProfileQuery,
  useGetAllCustomerQuery,
  useGetSingleCustomerQuery,
} = customerApi;
