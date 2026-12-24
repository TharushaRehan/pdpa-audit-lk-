const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export const parseDate = (value) => new Date(`${value.slice(0, 10)}T00:00:00Z`);
export const formatDate = (value) => DATE_FORMAT.format(parseDate(value));
