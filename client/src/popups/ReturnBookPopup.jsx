import React from "react";
import { useDispatch } from "react-redux";
import { Undo2 } from "lucide-react";
import { toggleReturnBookPopup } from "../store/slices/popUpSlice";
import { returnBorrowedBook } from "../store/slices/borrowSlice";
import Modal from "./Modal";
import Button from "../components/ui/Button";
import Field from "../components/ui/Field";

const ReturnBookPopup = ({ borrowId, email }) => {
  const dispatch = useDispatch();
  const close = () => dispatch(toggleReturnBookPopup());

  const handleReturnBook = (e) => {
    e.preventDefault();
    dispatch(returnBorrowedBook(borrowId));
    dispatch(toggleReturnBookPopup());
  };

  return (
    <Modal
      title="Return Book"
      subtitle="Confirm that this book is back in the library"
      icon={<Undo2 className="h-6 w-6" />}
      onClose={close}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button type="submit" form="return-form">Confirm Return</Button>
        </>
      }
    >
      <form id="return-form" onSubmit={handleReturnBook}>
        <Field label="Borrower email" type="email" value={email || ""} readOnly inputClassName="bg-cream" />
      </form>
    </Modal>
  );
};

export default ReturnBookPopup;
