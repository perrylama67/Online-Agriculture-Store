import Sidebar from "./SideBar";

function FarmerPageLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F3F5EE] text-gray-900 lg:flex-row">
      <Sidebar />
      <main className="min-w-0 flex-1 p-4 sm:p-8">{children}</main>
    </div>
  );
}

export default FarmerPageLayout;
