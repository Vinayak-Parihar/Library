import { API_BASE } from "../../config.js";
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import axios from "../../api/http.js";

const URL = `${API_BASE}/categories`;
const errorMessage = (error, fallback) => error.response?.data?.message || fallback;

export const fetchCategories = createAsyncThunk("categories/fetch", async (_, { rejectWithValue }) => {
  try {
    const { data } = await axios.get(`${URL}/`, { withCredentials: true });
    return data.categories;
  } catch (error) {
    return rejectWithValue(errorMessage(error, "Failed to load categories"));
  }
});

export const addCategory = createAsyncThunk("categories/add", async (name, { rejectWithValue }) => {
  try {
    const { data } = await axios.post(`${URL}/`, { name }, { withCredentials: true });
    return data;
  } catch (error) {
    return rejectWithValue(errorMessage(error, "Failed to add category"));
  }
});

export const updateCategory = createAsyncThunk("categories/update", async ({ id, name }, { rejectWithValue }) => {
  try {
    const { data } = await axios.put(`${URL}/${id}`, { name }, { withCredentials: true });
    return data;
  } catch (error) {
    return rejectWithValue(errorMessage(error, "Failed to rename category"));
  }
});

export const deleteCategory = createAsyncThunk("categories/delete", async (id, { rejectWithValue }) => {
  try {
    const { data } = await axios.delete(`${URL}/${id}`, { withCredentials: true });
    return { id, message: data.message };
  } catch (error) {
    return rejectWithValue(errorMessage(error, "Failed to delete category"));
  }
});

const byName = (a, b) => a.name.localeCompare(b.name);

const categorySlice = createSlice({
  name: "categories",
  initialState: {
    categories: [],
    loading: false, // initial list load
    saving: false,  // add / rename / delete in flight
    error: null,
    message: null,
  },
  reducers: {
    resetCategorySlice: (state) => {
      state.error = null;
      state.message = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCategories.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchCategories.fulfilled, (state, action) => {
        state.loading = false;
        state.categories = action.payload;
      })
      .addCase(fetchCategories.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      .addCase(addCategory.fulfilled, (state, action) => {
        state.saving = false;
        state.categories = [...state.categories, action.payload.category].sort(byName);
        state.message = action.payload.message;
      })
      .addCase(updateCategory.fulfilled, (state, action) => {
        state.saving = false;
        const updated = action.payload.category;
        state.categories = state.categories
          .map((c) => (c._id === updated._id ? { ...c, name: updated.name } : c))
          .sort(byName);
        state.message = action.payload.message;
      })
      .addCase(deleteCategory.fulfilled, (state, action) => {
        state.saving = false;
        state.categories = state.categories.filter((c) => c._id !== action.payload.id);
        state.message = action.payload.message;
      })

      .addMatcher(
        (action) => [addCategory.pending.type, updateCategory.pending.type, deleteCategory.pending.type].includes(action.type),
        (state) => {
          state.saving = true;
          state.error = null;
        }
      )
      .addMatcher(
        (action) => [addCategory.rejected.type, updateCategory.rejected.type, deleteCategory.rejected.type].includes(action.type),
        (state, action) => {
          state.saving = false;
          state.error = action.payload;
        }
      );
  },
});

export const { resetCategorySlice } = categorySlice.actions;
export default categorySlice.reducer;
