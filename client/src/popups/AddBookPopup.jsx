import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { BookPlus } from "lucide-react";
import { addNewBook } from "../store/slices/bookSlice";
import { toggleAddBookPopup } from "../store/slices/popUpSlice";
import { fetchCategories } from "../store/slices/categorySlice";
import Modal from "./Modal";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";

const AddBookPopup = () => {
  const dispatch = useDispatch();
  const { categories = [], loading: categoriesLoading } = useSelector((state) => state.categories || {});

  // Categories are managed on the admin Categories page; always load the latest list
  useEffect(() => {
    dispatch(fetchCategories());
  }, [dispatch]);

  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [coverImage, setCoverImage] = useState(null);
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("");
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");

  // Enter in any one-line field submits; in the description it starts a new line
  const handleAddBook = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (![title, author, categoryId, description, price, quantity].every((value) => String(value).trim())) {
      setError("Fill in title, author, category, description, price and quantity");
      return;
    }
    if (Number(price) <= 0) return setError("Price must be more than 0");
    if (!Number.isInteger(Number(quantity)) || Number(quantity) < 0) return setError("Quantity must be a whole number, 0 or more");
    setError("");
    setSaving(true);
    const formData = new FormData();
    formData.append("title", title);
    formData.append("author", author);
    formData.append("categoryId", categoryId);
    formData.append("description", description);
    formData.append("price", price);
    formData.append("quantity", quantity);
    if (coverImage) formData.append("coverImage", coverImage);

    await dispatch(addNewBook(formData)); // closes the popup and reloads the list on success
    setSaving(false);
  };

  const close = () => dispatch(toggleAddBookPopup());
  const loadingCategories = categoriesLoading && categories.length === 0;

  return (
    <Modal
      title="Add New Book"
      subtitle="Add a title to the library catalog"
      icon={<BookPlus className="h-6 w-6" />}
      onClose={close}
      footer={
        <>
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button type="submit" form="add-book-form" loading={saving}>{saving ? "Adding…" : "Add Book"}</Button>
        </>
      }
    >
      <form id="add-book-form" onSubmit={handleAddBook} noValidate className="space-y-4">
        <Field label="Title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Book title" />
        <Field label="Author" type="text" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Author name" />
        <Field
          label="Category"
          as="select"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          disabled={loadingCategories}
          hint={!categoriesLoading && categories.length === 0 ? "No categories yet. Add one from the Categories page in the sidebar." : undefined}
        >
          <option value="">{loadingCategories ? "Loading categories…" : "Select category"}</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </Field>
        <Field
          label="Description"
          as="textarea"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Book description"
        />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Price (₹)" type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0.00" />
          <Field label="Quantity" type="number" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="0" />
        </div>
        <Field
          label="Cover image"
          type="file"
          accept="image/*"
          onChange={(e) => setCoverImage(e.target.files[0])}
          inputClassName="py-2.5 text-sm text-ink-soft file:mr-4 file:rounded-lg file:border-0 file:bg-brand-tint file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-brand-strong hover:file:bg-orange-100"
        />
        {error && <p role="alert" className="field-error m-0">{error}</p>}
      </form>
    </Modal>
  );
};

export default AddBookPopup;
