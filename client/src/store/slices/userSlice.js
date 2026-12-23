import { API_BASE } from "../../config.js";
import { createSlice } from "@reduxjs/toolkit";
import axios from "axios";
import toast from "react-hot-toast";
import { toggleAddNewAdminPopup } from "./popUpSlice";

const userSlice = createSlice({
  name: "users",
  initialState: {
    allUsers: [],
    loading: false,
    adding: false,
    error: null,
  },
  reducers: {
    getUsersRequest: (state) => {
      state.loading = true;
      state.error = null;
    },
    getUsersSuccess: (state, action) => {
      state.loading = false;
      state.allUsers = action.payload;
    },
    getUsersFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    addNewUserRequest: (state) => {
      state.adding = true;
    },
    addNewUserSuccess: (state, action) => {
      state.adding = false;
      state.allUsers.unshift(action.payload);
    },
    addNewUserFailure: (state) => {
      state.adding = false;
    },
    addNewAdminRequest: (state) => {
      state.loading = true;
    },
    addNewAdminSuccess: (state, action) => {
      state.loading = false;
      state.allUsers.push(action.payload);
    },
    addNewAdminFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const { 
  getUsersRequest, getUsersSuccess, getUsersFailure, 
  addNewAdminRequest, addNewAdminSuccess, addNewAdminFailure,
  addNewUserRequest, addNewUserSuccess, addNewUserFailure,
} = userSlice.actions;

// --- Thunks ---

export const getUsers = () => async (dispatch) => {
  dispatch(getUsersRequest());
  try {
    const { data } = await axios.get(`${API_BASE}/users/`, { 
      withCredentials: true 
    });
    dispatch(getUsersSuccess(data.users));
  } catch (error) {
    // 🔥 Safety Check: If server is down, error.response is undefined
    const message = error.response?.data?.message || "Internal Server Error or Network Issue";
    dispatch(getUsersFailure(message));
  }
};

// Resolves to true when the user was created, so the caller can close its form
export const addNewUser = (userData) => async (dispatch) => {
  dispatch(addNewUserRequest());
  try {
    const { data } = await axios.post(`${API_BASE}/users/`, userData, {
      withCredentials: true,
    });
    dispatch(addNewUserSuccess(data.user));
    toast.success(data.message || "User added");
    return true;
  } catch (error) {
    dispatch(addNewUserFailure());
    toast.error(error.response?.data?.message || "Failed to add user");
    return false;
  }
};

export const addNewAdmin = (formData) => async (dispatch) => {
  dispatch(addNewAdminRequest());
  try {
    const { data } = await axios.post(
      `${API_BASE}/users/admin`, // matched to your backend router
      formData,
      { 
        withCredentials: true,
        headers: { "Content-Type": "multipart/form-data" } // For avatar uploads
      }
    );
    dispatch(addNewAdminSuccess(data.user));
    toast.success(data.message || "Admin Added!");
    dispatch(toggleAddNewAdminPopup()); // Close the popup after success
  } catch (error) {
    const message = error.response?.data?.message || "Failed to add Admin";
    dispatch(addNewAdminFailure(message));
    toast.error(message);
  }
};

export default userSlice.reducer;