import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import { Loader2, User } from "lucide-react";
import Modal from "./Modal";
import { fetchStudent } from "../api/students";
import { formatDate } from "../api/library";
import { studentStatus } from "../constants/studentStatus";

const ViewStudentPopup = ({ studentId, onClose }) => {
  const [student, setStudent] = useState(null);

  useEffect(() => {
    fetchStudent(studentId)
      .then((data) => setStudent(data.user))
      .catch((error) => {
        toast.error(error.response?.data?.message || "Could not load the student");
        onClose();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per student
  }, [studentId]);

  const rows = student && [
    ["Library number", student.libraryNo],
    ["Full name", student.name],
    ["Course", student.course],
    ["Class", student.className],
    ["Date of birth", student.dob && formatDate(student.dob)],
    ["Gender", student.gender],
    ["Blood group", student.bloodGroup],
    ["Mobile number", student.mobile],
    ["Email", student.email],
    ["Address", student.address],
    ["Account", studentStatus(student).label],
    ["Setup email", student.passwordSet ? "Password already set" : studentStatus(student).detail],
  ];

  return (
    <Modal title="Student Details" icon={<User className="w-6 h-6" />} onClose={onClose}>
      {!student ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-orange-500" /></div>
      ) : (
        <dl className="divide-y divide-gray-100">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-3 gap-3 py-2.5">
              <dt className="text-[10px] uppercase tracking-[0.18em] text-gray-400 font-bold pt-0.5">{label}</dt>
              <dd className="col-span-2 text-sm text-gray-900 break-words">{value || "—"}</dd>
            </div>
          ))}
        </dl>
      )}
    </Modal>
  );
};

export default ViewStudentPopup;
