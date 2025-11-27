/**
 * Formats a Date object into a YYYY-MM-DD string.
 * @param d The date to format.
 * @returns The formatted date string.
 */
export const formatDateToYyyyMmDd = (d: Date): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};


/**
 * Gets the current local date as a YYYY-MM-DD string.
 * @returns The current date string.
 */
export const getLocalDate = (): string => {
  return formatDateToYyyyMmDd(new Date());
};
