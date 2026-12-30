import React, { useId, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { updatePassword } from "../store/slices/authSlice";
import { User, Lock, Eye, EyeOff } from "lucide-react";
import toast from "react-hot-toast";
import ProfileDetails from "./ProfileDetails";
import Modal from "./Modal";
import Button from "../components/ui/Button";

// Password input with a show/hide button. The label is connected to the input.
const PasswordField = ({ label, value, onChange, autoComplete }) => {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          className="field-input pr-12"
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={show}
          className="btn btn-ghost btn-icon btn-sm absolute right-1 top-1/2 -translate-y-1/2"
        >
          {show ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
};

const ProfilePopup = ({ onClose }) => {
  const dispatch = useDispatch();
  const { user, loading } = useSelector((state) => state.auth);

  const [tab, setTab] = useState("info"); // "info" | "password"
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmNewPassword: "",
  });

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmNewPassword) {
      toast.error("New passwords do not match");
      return;
    }
    // Stay open on failure, so the user can correct the fields and retry
    const changed = await dispatch(updatePassword(passwords));
    if (!changed) return;
    setPasswords({ currentPassword: "", newPassword: "", confirmNewPassword: "" });
    onClose();
  };

  const initials = user?.name
    ? user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)
    : "?";

  const tabs = [
    { key: "info", label: "Info", icon: User },
    { key: "password", label: "Password", icon: Lock },
  ];

  return (
    <Modal
      title="My Profile"
      icon={<User className="h-6 w-6" />}
      onClose={onClose}
      size="sm"
      dismissOnBackdrop
      footer={
        tab === "password" && (
          <>
            <Button variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" form="password-form" loading={loading}>{loading ? "Updating…" : "Update Password"}</Button>
          </>
        )
      }
    >
      <div className="-mx-1 mb-5 flex items-center gap-4">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-[1.5px] border-line">
          {user?.avatar?.url ? (
            <img src={user.avatar.url} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-brand-strong" aria-hidden="true">
              <span className="font-serif text-xl font-bold text-white">{initials}</span>
            </div>
          )}
        </div>
        <p className="m-0 min-w-0 break-words font-serif text-lg font-bold text-ink">{user?.name}</p>
      </div>

      <div role="tablist" aria-label="Profile sections" className="mb-5 flex border-b border-line">
        {tabs.map((tabItem) => {
          const { key, label } = tabItem;
          return (
          <button
            key={key}
            type="button"
            role="tab"
            id={`profile-tab-${key}`}
            aria-selected={tab === key}
            aria-controls={`profile-panel-${key}`}
            onClick={() => setTab(key)}
            className={`-mb-px flex min-h-11 flex-1 items-center justify-center gap-2 border-b-2 text-xs font-semibold uppercase tracking-[0.1em] transition-colors ${
              tab === key ? "border-brand-strong text-brand-strong" : "border-transparent text-ink-soft hover:text-ink"
            }`}
          >
            <tabItem.icon className="h-3.5 w-3.5" aria-hidden="true" />
            {label}
          </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`profile-panel-${tab}`} aria-labelledby={`profile-tab-${tab}`}>
        {tab === "info" && <ProfileDetails />}

        {tab === "password" && (
          <form id="password-form" onSubmit={handlePasswordChange} className="space-y-4">
            <PasswordField
              label="Current password"
              autoComplete="current-password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            />
            <PasswordField
              label="New password"
              autoComplete="new-password"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            />
            <PasswordField
              label="Confirm new password"
              autoComplete="new-password"
              value={passwords.confirmNewPassword}
              onChange={(e) => setPasswords({ ...passwords, confirmNewPassword: e.target.value })}
            />
          </form>
        )}
      </div>
    </Modal>
  );
};

export default ProfilePopup;
