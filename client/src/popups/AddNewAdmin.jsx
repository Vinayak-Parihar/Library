import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { KeyRound, ImagePlus } from "lucide-react";
import { addNewAdmin } from "../store/slices/userSlice";
import { toggleAddNewAdminPopup } from "../store/slices/popUpSlice";
import Modal from "./Modal";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";

const AddNewAdmin = () => {
  const dispatch = useDispatch();
  const { adding } = useSelector((state) => state.users || {});

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [avatar, setAvatar] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);

  // Handle Image Preview
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        setAvatarPreview(reader.result);
        setAvatar(file);
      };
    }
  };

  const handleAddNewAdmin = (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append("name", name);
    formData.append("email", email);
    formData.append("password", password);
    if (avatar) formData.append("avatar", avatar);

    dispatch(addNewAdmin(formData));
  };

  const close = () => dispatch(toggleAddNewAdminPopup());
  const initials = name.trim()
    ? name.trim().split(/\s+/).map((part) => part[0]).join("").toUpperCase().slice(0, 2)
    : "";

  return (
    <Modal
      title="Add New Admin"
      subtitle="Admins can manage books, students and requests"
      icon={<KeyRound className="h-6 w-6" />}
      onClose={close}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button type="submit" form="admin-form" loading={adding}>{adding ? "Adding…" : "Add Admin"}</Button>
        </>
      }
    >
      <form id="admin-form" onSubmit={handleAddNewAdmin} className="space-y-4">
        <div className="flex items-center gap-4">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-[1.5px] border-line bg-cream-deep font-serif text-xl font-bold text-ink-soft"
            aria-hidden="true"
          >
            {avatarPreview ? <img src={avatarPreview} alt="" className="h-full w-full object-cover" /> : initials || "A"}
          </div>
          <div>
            <label className="btn btn-outline btn-sm cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-strong">
              <ImagePlus size={16} aria-hidden="true" />
              {avatarPreview ? "Change photo" : "Add photo"}
              <input type="file" className="sr-only" onChange={handleImageChange} accept="image/*" />
            </label>
            <p className="field-hint m-0 mt-1.5">Optional</p>
          </div>
        </div>

        <Field label="Full name" type="text" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
        <Field label="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        <Field
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={6}
          required
          autoComplete="new-password"
          hint="At least 6 characters"
        />
      </form>
    </Modal>
  );
};

export default AddNewAdmin;
