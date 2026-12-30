import React from "react";
import { useDispatch } from "react-redux";
import { BookOpen } from "lucide-react";
import { toggleReadBookPopup } from "../store/slices/popUpSlice";
import Modal from "./Modal";
import Button from "../components/ui/Button";

const Row = ({ label, children, className = "col-span-2" }) => (
  <div className={className}>
    <dt className="field-label">{label}</dt>
    <dd className="m-0 rounded-xl border-[1.5px] border-line bg-cream px-4 py-2.5 text-sm text-ink">{children}</dd>
  </div>
);

const ReadBookPopup = ({ book = {} }) => {
  const dispatch = useDispatch();
  const close = () => dispatch(toggleReadBookPopup());

  return (
    <Modal
      title="Book Details"
      icon={<BookOpen className="h-6 w-6" />}
      onClose={close}
      dismissOnBackdrop
      footer={<Button variant="secondary" onClick={close}>Close</Button>}
    >
      {book?.coverImage?.url && (
        <div className="mb-5 flex justify-center">
          <img src={book.coverImage.url} alt={`Cover of ${book.title}`} className="h-40 w-28 rounded-lg object-cover shadow-md" />
        </div>
      )}

      <dl className="m-0 grid grid-cols-2 gap-4">
        <Row label="Book title"><span className="font-semibold">{book?.title || "N/A"}</span></Row>
        <Row label="Author">{book?.author || "N/A"}</Row>
        <Row label="Category">{book?.category || "N/A"}</Row>
        <Row label="Description"><span className="leading-relaxed">{book?.description || "N/A"}</span></Row>
        <Row label="Price" className="col-span-1">₹{book?.price ? book.price.toFixed(2) : "N/A"}</Row>
        <Row label="Quantity" className="col-span-1">{book?.quantity ?? "N/A"}</Row>
      </dl>
    </Modal>
  );
};

export default ReadBookPopup;
