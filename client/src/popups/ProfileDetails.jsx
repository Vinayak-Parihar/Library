// The "Info" tab of My Profile: a student reads their details, or asks to change them
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";
import { Loader2, Pencil } from "lucide-react";
import { getUserSuccess } from "../store/slices/authSlice";
import { fetchMyProfile, requestProfileChange } from "../api/profile";
import {
  BLOOD_GROUPS,
  COURSES,
  GENDERS,
  MOBILE_PATTERN,
  PROFILE_FIELD_LABELS,
  classesFor,
  formatDate,
} from "../constants/studentFields";

const labelClass = "block text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-1";
const valueClass = "m-0 px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-800 font-semibold break-words";
const inputClass =
  "w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm text-gray-900 outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400 disabled:bg-gray-100 disabled:text-gray-500";

const EDITABLE = Object.keys(PROFILE_FIELD_LABELS);
const RECENT_MS = 7 * 24 * 3600 * 1000;

const display = (field, value) => (field === "dob" ? formatDate(value) : value);

// What happened to the last change request
const RequestNotice = ({ request }) => {
  const [openedAt] = useState(() => Date.now());
  if (!request) return null;

  if (request.status === "pending") {
    return (
      <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <p className="m-0 font-bold">Waiting for admin approval</p>
        <ul className="mt-1 mb-0 pl-4 list-disc break-words">
          {Object.entries(request.changes).map(([field, value]) => (
            <li key={field}>{PROFILE_FIELD_LABELS[field]}: {display(field, value)}</li>
          ))}
        </ul>
      </div>
    );
  }
  if (request.status === "rejected") {
    return (
      <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
        <p className="m-0 font-bold">Your last change request was not approved</p>
        {request.note && <p className="mt-1 mb-0 break-words">Reason: {request.note}</p>}
      </div>
    );
  }
  if (openedAt - new Date(request.reviewedAt).getTime() > RECENT_MS) return null;
  return (
    <div className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-xs font-bold text-green-800">
      Your last change request was approved.
    </div>
  );
};

const Select = ({ options, value, ...props }) => (
  <select {...props} value={value} className={inputClass}>
    <option value="" disabled>Select</option>
    {/* An old value outside the list stays visible until it is changed */}
    {(value && !options.includes(value) ? [value, ...options] : options).map((option) => (
      <option key={option} value={option}>{option}</option>
    ))}
  </select>
);

const ProfileDetails = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const isStudent = user?.role === "user";

  // Contact details are not part of the signed-in user: fetched only when this window opens
  const [profile, setProfile] = useState(null);
  const [request, setRequest] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [form, setForm] = useState(null); // null = reading, object = editing
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let open = true;
    fetchMyProfile()
      .then((data) => {
        if (!open) return;
        setProfile(data.profile);
        setRequest(data.request);
        // An approved change shows in the header straight away
        dispatch(getUserSuccess(data.profile));
      })
      .catch(() => open && setLoadFailed(true));
    return () => {
      open = false;
    };
  }, [dispatch]);

  const startEditing = () => {
    const waiting = request?.status === "pending" ? request.changes : {};
    setForm(Object.fromEntries(EDITABLE.map((field) => [field, waiting[field] ?? profile[field] ?? ""])));
  };

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const setCourse = (e) => {
    const course = e.target.value;
    setForm((f) => ({ ...f, course, className: classesFor(course).includes(f.className) ? f.className : "" }));
  };

  const send = async (e) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    try {
      const data = await requestProfileChange(form);
      setRequest(data.request);
      setForm(null);
      toast.success(data.message);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not send the request");
    } finally {
      setSending(false);
    }
  };

  if (form) {
    // A field that was filled cannot be emptied; one that was blank may stay blank
    const props = (field) => ({ id: `profile-${field}`, value: form[field], onChange: set(field), required: Boolean(profile[field]) });
    const field = (name, control, wide) => (
      <div className={wide ? "col-span-2" : ""}>
        <label htmlFor={`profile-${name}`} className={labelClass}>{PROFILE_FIELD_LABELS[name]}</label>
        {control}
      </div>
    );

    return (
      <form onSubmit={send}>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label htmlFor="profile-libraryNo" className={labelClass}>Library Number (cannot be changed)</label>
            <input id="profile-libraryNo" value={profile.libraryNo || "Not added"} disabled className={inputClass} />
          </div>
          {field("name", <input {...props("name")} minLength={2} maxLength={100} className={inputClass} />, true)}
          {field("course", <Select {...props("course")} onChange={setCourse} options={COURSES} />)}
          {field("className", <Select {...props("className")} options={classesFor(form.course)} />)}
          {field("gender", <Select {...props("gender")} options={GENDERS} />)}
          {field("bloodGroup", <Select {...props("bloodGroup")} options={BLOOD_GROUPS} />)}
          {field("dob", <input {...props("dob")} type="date" className={inputClass} />)}
          {field(
            "mobile",
            <input
              {...props("mobile")}
              type="tel"
              maxLength={15}
              // Only a new number has to fit: an old one may have been stored as typed
              pattern={form.mobile === (profile.mobile ?? "") ? undefined : MOBILE_PATTERN}
              title="10 digits starting with 6, 7, 8 or 9"
              className={inputClass}
            />
          )}
          {field("email", <input {...props("email")} type="email" maxLength={254} className={inputClass} />, true)}
          {field("address", <textarea {...props("address")} rows={3} maxLength={500} className={`${inputClass} resize-none`} />, true)}
        </div>

        <p className="mt-3 mb-0 text-center text-xs text-gray-400">
          Your details change only after the library approves them.
        </p>
        <div className="flex gap-3 pt-3">
          <button
            type="button"
            onClick={() => setForm(null)}
            className="flex-1 py-2.5 rounded-xl border-2 border-gray-200 text-gray-500 text-sm font-bold hover:bg-gray-50 transition-all"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={sending}
            className="flex-1 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {sending && <Loader2 className="w-4 h-4 animate-spin" />}
            Send for approval
          </button>
        </div>
      </form>
    );
  }

  const details = profile || user || {};
  // Until the request finishes, the fields it brings show a dash rather than "Not added"
  const fetched = (value) => (profile ? value || "Not added" : loadFailed ? "Unavailable" : "—");

  const rows = [
    { label: "Full Name", value: details.name, wide: true },
    ...(isStudent
      ? [
          { label: "Library Number", value: details.libraryNo || "Not added" },
          { label: "Course", value: details.course || "Not added" },
          { label: "Class", value: details.className || "Not added" },
          { label: "Gender", value: details.gender || "Not added" },
          { label: "Date of Birth", value: fetched(formatDate(profile?.dob)) },
          { label: "Blood Group", value: fetched(profile?.bloodGroup) },
          { label: "Mobile Number", value: fetched(profile?.mobile), wide: true },
        ]
      : []),
    { label: "Email Address", value: details.email, wide: true },
    ...(isStudent ? [{ label: "Address", value: fetched(profile?.address), wide: true }] : []),
    { label: "Account Status", value: user?.accountVerified ? "Verified ✓" : "Unverified" },
    { label: "Member Since", value: new Date(user?.createdAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) },
  ];

  return (
    <>
      <RequestNotice request={request} />

      {isStudent && (
        <button
          type="button"
          onClick={startEditing}
          disabled={!profile}
          className="w-full mb-4 py-2.5 rounded-xl bg-black text-white text-sm font-bold hover:bg-orange-600 transition-all disabled:opacity-40 flex items-center justify-center gap-2"
        >
          <Pencil className="w-4 h-4" />
          {request?.status === "pending" ? "Change your request" : "Edit details"}
        </button>
      )}

      <dl className="grid grid-cols-2 gap-3">
        {rows.map(({ label, value, wide }) => (
          <div key={label} className={wide ? "col-span-2" : ""}>
            <dt className={labelClass}>{label}</dt>
            <dd className={valueClass}>{value || "N/A"}</dd>
          </div>
        ))}
      </dl>
    </>
  );
};

export default ProfileDetails;
