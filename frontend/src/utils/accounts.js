const isAdmin = ({ role }) => role === "admin";

export const adminAccounts = (accounts) => accounts.filter(isAdmin);
export const ordinaryUsers = (accounts) => accounts.filter((account) => !isAdmin(account));
