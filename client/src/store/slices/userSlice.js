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
    invites: null, // setup email queue: { queued, sentToday, dailyLimit, emailReady }
  },
  reducers: {
    getUsersRequest: (state) => {
      state.loading = true;
      state.error = null;
    },
    getUsersSuccess: (state, action) => {
      state.loading = false;
      state.allUsers = action.payload.users;
      state.invites = action.payload.invites;
    },
    getUsersFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    // A student was added or changed (see api/students.js)
    userSaved: (state, action) => {
      const index = state.allUsers.findIndex((u) => u.id === action.payload.id);
      if (index === -1) state.allUsers.unshift({ activeBorrows: 0, ...action.payload });
      else state.allUsers[index] = { ...state.allUsers[index], ...action.payload };
    },
    addNewAdminRequest: (state) => {
      state.adding = true;
    },
    addNewAdminSuccess: (state, action) => {
      state.adding = false;
      state.allUsers = state.allUsers.filter((u) => u._id !== action.payload._id);
      state.allUsers.unshift(action.payload);
    },
    addNewAdminFailure: (state) => {
      state.adding = false;
    },
  },
});

export const { 
  getUsersRequest, getUsersSuccess, getUsersFailure, 
  addNewAdminRequest, addNewAdminSuccess, addNewAdminFailure,
  userSaved,
} = userSlice.actions;

// --- Thunks ---

export const getUsers = () => async (dispatch) => {
  dispatch(getUsersRequest());
  try {
    const { data } = await axios.get(`${API_BASE}/users/`, { 
      withCredentials: true 
    });
    dispatch(getUsersSuccess(data));
  } catch (error) {
    // 🔥 Safety Check: If server is down, error.response is undefined
    const message = error.response?.data?.message || "Internal Server Error or Network Issue";
    dispatch(getUsersFailure(message));
  }
};

export const addNewAdmin = (formData) => async (dispatch) => {
  dispatch(addNewAdminRequest());
  try {
    const { data } = await axios.post(
      `${API_BASE}/users/admin`, // matched to your backend router
      formData,
      { withCredentials: true } // axios sets the multipart boundary itself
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