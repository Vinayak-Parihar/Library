// Library rule: ₹2 for every day (or part of a day) a book is returned after its due date.
export const FINE_PER_DAY = 2;
const DAY_MS = 24 * 60 * 60 * 1000;

export const calculateFine = (dueDate, returnDate) => {
  if (!dueDate || !returnDate) return 0;

  // No fine if returned on time
  if (returnDate <= dueDate) return 0;

  const daysOverdue = Math.ceil((returnDate - dueDate) / DAY_MS);
  return daysOverdue * FINE_PER_DAY;
};
