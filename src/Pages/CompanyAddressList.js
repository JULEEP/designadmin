// CompanyAddressList.jsx
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  FaTrash, FaEye, FaTimes, FaSpinner, FaBuilding, FaMapMarkerAlt,
  FaPhone, FaEnvelope, FaGlobe, FaIdCard, FaUser,
  FaCheckCircle, FaTimesCircle, FaPlus, FaEdit, FaSave, FaStore, FaClock
} from "react-icons/fa";
import axios from "axios";

// ✅ Use env variable or fallback
const API_BASE = process.env.REACT_APP_API_URL 
  ? `${process.env.REACT_APP_API_URL}/api/admin` 
  : "https://designback.onrender.com/api/admin";

const emptyForm = {
  label: "Office",
  fullName: "",
  companyName: "",
  mobile: "",
  alternateMobile: "",
  email: "",
  addressLine1: "",
  addressLine2: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
  country: "India",
  latitude: "",
  longitude: "",
  openingHours: "Mon-Sat: 10:00 AM - 7:00 PM",
  isPickupLocation: true,
  isDefault: false,
  isActive: true,
};

export default function CompanyAddressList() {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const addressesPerPage = 5;

  // Popup state
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState(null);

  // ------------------------------------------------------------
  // FETCH
  // ------------------------------------------------------------
  const fetchAddresses = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/companyaddress`);
      if (res.data.success) {
        setAddresses(res.data.data || []);
      }
    } catch (err) {
      console.error("Fetch error:", err);
      // alert hata diya taaki error pe UI block na ho
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAddresses();
  }, []);

  // ------------------------------------------------------------
  // ADD / EDIT SUBMIT (No validation as requested)
  // ------------------------------------------------------------
  const openAddModal = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowFormModal(true);
  };

  const openEditModal = (addr) => {
    setEditingId(addr._id);
    setForm({
      ...emptyForm,
      ...addr,
      latitude: addr.latitude ?? "",
      longitude: addr.longitude ?? "",
    });
    setShowFormModal(true);
  };

  const closeFormModal = () => {
    setShowFormModal(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      // Convert empty lat/lng to null
      if (payload.latitude === "") payload.latitude = null;
      if (payload.longitude === "") payload.longitude = null;

      if (editingId) {
        // UPDATE
        const res = await axios.put(`${API_BASE}/companyaddress/${editingId}`, payload);
        if (res.data.success) {
          closeFormModal();
          fetchAddresses();
        }
      } else {
        // CREATE
        const res = await axios.post(`${API_BASE}/companyaddress`, payload);
        if (res.data.success) {
          closeFormModal();
          fetchAddresses();
        }
      }
    } catch (err) {
      console.error("Submit error:", err);
      alert(err.response?.data?.message || "Operation failed");
    } finally {
      setSaving(false);
    }
  };

  // ------------------------------------------------------------
  // DELETE
  // ------------------------------------------------------------
  const handleDelete = async (id, name) => {
    if (!window.confirm(`Are you sure you want to delete "${name || 'this address'}"?`)) return;
    try {
      const res = await axios.delete(`${API_BASE}/companyaddress/${id}`);
      if (res.data.success) {
        setAddresses(addresses.filter((a) => a._id !== id));
        if (selectedAddress?._id === id) {
          setShowViewModal(false);
          setSelectedAddress(null);
        }
      }
    } catch (err) {
      console.error("Delete error:", err);
      alert(err.response?.data?.message || "Failed to delete address");
    }
  };

  // ------------------------------------------------------------
  // VIEW
  // ------------------------------------------------------------
  const handleView = (addr) => {
    setSelectedAddress(addr);
    setShowViewModal(true);
  };

  // ------------------------------------------------------------
  // FILTER + PAGINATION
  // ------------------------------------------------------------
  const filtered = addresses.filter((a) => {
    const s = search.toLowerCase();
    return (
      (a.fullName || "").toLowerCase().includes(s) ||
      (a.companyName || "").toLowerCase().includes(s) ||
      (a.mobile || "").toLowerCase().includes(s) ||
      (a.email || "").toLowerCase().includes(s) ||
      (a.city || "").toLowerCase().includes(s) ||
      (a.state || "").toLowerCase().includes(s) ||
      (a.pincode || "").toLowerCase().includes(s)
    );
  });

  const indexOfLast = currentPage * addressesPerPage;
  const indexOfFirst = indexOfLast - addressesPerPage;
  const currentAddresses = filtered.slice(indexOfFirst, indexOfLast);
  const totalPages = Math.ceil(filtered.length / addressesPerPage) || 1;

  return (
    <div className="p-4 md:p-6 border rounded-xl shadow-xl bg-white/90 backdrop-blur-sm relative">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div>
          <h2 className="text-2xl font-bold bg-gradient-to-r from-purple-600 to-indigo-600 bg-clip-text text-transparent flex items-center gap-2">
            <FaStore /> Company / Pickup Addresses
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Manage all office locations used for pickup & delivery
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-sm text-gray-500 bg-gray-100 px-3 py-1 rounded-full">
            Total: {filtered.length}
          </div>
          <button
            onClick={openAddModal}
            className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-5 py-2.5 rounded-xl hover:shadow-lg transition-all duration-300 flex items-center gap-2 font-semibold"
          >
            <FaPlus /> Add Address
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="mb-6">
        <input
          className="w-full md:w-1/3 p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 shadow-sm"
          placeholder="🔍 Search by name, company, city, mobile..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setCurrentPage(1);
          }}
        />
      </div>

      {/* Loading / Empty / Table */}
      {loading && addresses.length === 0 ? (
        <div className="flex justify-center items-center h-64">
          <div className="text-center">
            <FaSpinner className="animate-spin text-4xl text-purple-600 mx-auto mb-4" />
            <p className="text-gray-600">Loading addresses...</p>
          </div>
        </div>
      ) : addresses.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 rounded-xl">
          <FaStore className="text-6xl text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500 mb-4">No company addresses added yet</p>
          <button
            onClick={openAddModal}
            className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-6 py-2.5 rounded-xl font-semibold hover:shadow-lg transition-all"
          >
            <FaPlus className="inline mr-2" /> Add Your First Address
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl">
                  <th className="p-3 text-left rounded-tl-xl">SL</th>
                  <th className="p-3 text-left">Label</th>
                  <th className="p-3 text-left">Contact</th>
                  <th className="p-3 text-left">Location</th>
                  <th className="p-3 text-left">Pickup</th>
                  <th className="p-3 text-left">Status</th>
                  <th className="p-3 text-left rounded-tr-xl">Action</th>
                </tr>
              </thead>
              <tbody>
                {currentAddresses.map((addr, index) => (
                  <tr
                    key={addr._id}
                    className="border-b border-gray-200 hover:bg-purple-50 transition-colors duration-200"
                  >
                    <td className="p-3 font-medium text-gray-600">
                      {index + 1 + indexOfFirst}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-800">
                          {addr.label || "Office"}
                        </span>
                        {addr.isDefault && (
                          <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-bold">
                            DEFAULT
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5">
                        {addr.companyName || addr.fullName}
                      </div>
                    </td>
                    <td className="p-3">
                      <div className="font-medium text-gray-800">{addr.fullName || "N/A"}</div>
                      <div className="text-xs text-gray-500">{addr.mobile || "N/A"}</div>
                    </td>
                    <td className="p-3">
                      <div className="text-sm text-gray-800">
                        {addr.city || "N/A"}, {addr.state || ""}
                      </div>
                      <div className="text-xs text-gray-500">{addr.pincode || ""}</div>
                    </td>
                    <td className="p-3">
                      {addr.isPickupLocation ? (
                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-semibold">
                          Yes
                        </span>
                      ) : (
                        <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full">
                          No
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      {addr.isActive ? (
                        <span className="flex items-center gap-1 text-green-600 bg-green-100 px-2 py-1 rounded-full w-fit text-xs">
                          <FaCheckCircle className="text-[10px]" /> Active
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-red-600 bg-red-100 px-2 py-1 rounded-full w-fit text-xs">
                          <FaTimesCircle className="text-[10px]" /> Inactive
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleView(addr)}
                          className="bg-blue-500 hover:bg-blue-600 text-white p-2 rounded-lg transition-all"
                          title="View"
                        >
                          <FaEye />
                        </button>
                        <button
                          onClick={() => openEditModal(addr)}
                          className="bg-amber-500 hover:bg-amber-600 text-white p-2 rounded-lg transition-all"
                          title="Edit"
                        >
                          <FaEdit />
                        </button>
                        <button
                          onClick={() => handleDelete(addr._id, addr.fullName)}
                          className="bg-red-500 hover:bg-red-600 text-white p-2 rounded-lg transition-all"
                          title="Delete"
                        >
                          <FaTrash />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-4">
            {currentAddresses.map((addr) => (
              <div
                key={addr._id}
                className="bg-white rounded-xl shadow-md border border-gray-200 p-4 hover:shadow-lg transition-all"
              >
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="font-bold text-lg text-gray-800 flex items-center gap-2">
                      {addr.label}
                      {addr.isDefault && (
                        <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-bold">
                          DEFAULT
                        </span>
                      )}
                    </h3>
                    <p className="text-sm text-gray-600 mt-0.5">{addr.fullName || "N/A"}</p>
                    <p className="text-xs text-gray-500">{addr.mobile || "N/A"}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleView(addr)}
                      className="bg-blue-500 hover:bg-blue-600 text-white p-2 rounded-lg"
                    >
                      <FaEye />
                    </button>
                    <button
                      onClick={() => openEditModal(addr)}
                      className="bg-amber-500 hover:bg-amber-600 text-white p-2 rounded-lg"
                    >
                      <FaEdit />
                    </button>
                    <button
                      onClick={() => handleDelete(addr._id, addr.fullName)}
                      className="bg-red-500 hover:bg-red-600 text-white p-2 rounded-lg"
                    >
                      <FaTrash />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-gray-700">
                  {addr.addressLine1 || "N/A"}
                  {addr.addressLine2 ? `, ${addr.addressLine2}` : ""}
                </p>
                <p className="text-sm text-gray-700 mt-1">
                  {addr.city || ""}, {addr.state || ""} - {addr.pincode || ""}
                </p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {addr.isPickupLocation && (
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
                      Pickup Available
                    </span>
                  )}
                  <span
                    className={`text-xs px-2 py-1 rounded-full ${
                      addr.isActive
                        ? "bg-green-100 text-green-600"
                        : "bg-red-100 text-red-600"
                    }`}
                  >
                    {addr.isActive ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {filtered.length > addressesPerPage && (
            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-6 pt-4 border-t">
              <button
                onClick={() => setCurrentPage(Math.max(currentPage - 1, 1))}
                disabled={currentPage === 1}
                className={`px-5 py-2 rounded-xl transition-all duration-300 ${
                  currentPage === 1
                    ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                    : "bg-gradient-to-r from-purple-500 to-indigo-500 text-white hover:shadow-lg"
                }`}
              >
                ← Previous
              </button>
              <span className="text-gray-600 font-medium">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage(Math.min(currentPage + 1, totalPages))}
                disabled={currentPage === totalPages}
                className={`px-5 py-2 rounded-xl transition-all duration-300 ${
                  currentPage === totalPages
                    ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                    : "bg-gradient-to-r from-purple-500 to-indigo-500 text-white hover:shadow-lg"
                }`}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}

      {/* ============================================================ */}
      {/* ADD / EDIT FORM MODAL (Using React Portal)                     */}
      {/* ============================================================ */}
      {showFormModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative max-w-3xl w-full max-h-[90vh] bg-white rounded-2xl shadow-2xl overflow-hidden animate-scaleIn">
            {/* Header */}
            <div className="flex justify-between items-center p-5 border-b bg-gradient-to-r from-purple-600 to-indigo-600">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                {editingId ? <FaEdit /> : <FaPlus />}
                {editingId ? "Edit Company Address" : "Add Company Address"}
              </h3>
              <button
                onClick={closeFormModal}
                className="text-white hover:bg-white/20 p-2 rounded-lg transition-all"
              >
                <FaTimes className="text-xl" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSubmit} className="p-6 overflow-auto max-h-[calc(90vh-160px)]">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Label */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Label *
                  </label>
                  <select
                    value={form.label}
                    onChange={(e) => handleChange("label", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                  >
                    <option>Office</option>
                    <option>Head Office</option>
                    <option>Branch</option>
                    <option>Warehouse</option>
                    <option>Factory</option>
                    <option>Other</option>
                  </select>
                </div>

                {/* Full name */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Contact Person *
                  </label>
                  <input
                    type="text"
                    value={form.fullName}
                    onChange={(e) => handleChange("fullName", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                    placeholder="John Doe"
                  />
                </div>

                {/* Company name */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={form.companyName}
                    onChange={(e) => handleChange("companyName", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                    placeholder="Acme Pvt Ltd"
                  />
                </div>

                {/* Mobile */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Mobile *
                  </label>
                  <input
                    type="tel"
                    value={form.mobile}
                    onChange={(e) => handleChange("mobile", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                    placeholder="9876543210"
                  />
                </div>

                {/* Alt mobile */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Alternate Mobile
                  </label>
                  <input
                    type="tel"
                    value={form.alternateMobile}
                    onChange={(e) => handleChange("alternateMobile", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                    placeholder="office@company.com"
                  />
                </div>

                {/* Address 1 */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Address Line 1 *
                  </label>
                  <input
                    type="text"
                    value={form.addressLine1}
                    onChange={(e) => handleChange("addressLine1", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                    placeholder="Plot No, Street, Area"
                  />
                </div>

                {/* Address 2 */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Address Line 2
                  </label>
                  <input
                    type="text"
                    value={form.addressLine2}
                    onChange={(e) => handleChange("addressLine2", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>

                {/* Landmark */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Landmark
                  </label>
                  <input
                    type="text"
                    value={form.landmark}
                    onChange={(e) => handleChange("landmark", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>

                {/* City */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    City *
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => handleChange("city", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>

                {/* State */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    State *
                  </label>
                  <input
                    type="text"
                    value={form.state}
                    onChange={(e) => handleChange("state", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>

                {/* Pincode */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Pincode *
                  </label>
                  <input
                    type="text"
                    value={form.pincode}
                    onChange={(e) => handleChange("pincode", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>

                {/* Country */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    value={form.country}
                    onChange={(e) => handleChange("country", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>

                {/* Lat */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.latitude}
                    onChange={(e) => handleChange("latitude", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>

                {/* Lng */}
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={form.longitude}
                    onChange={(e) => handleChange("longitude", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>

                {/* Opening hours */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Opening Hours
                  </label>
                  <input
                    type="text"
                    value={form.openingHours}
                    onChange={(e) => handleChange("openingHours", e.target.value)}
                    className="w-full p-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 outline-none"
                  />
                </div>

                {/* Toggles */}
                <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-gray-50 p-4 rounded-xl">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isPickupLocation}
                      onChange={(e) => handleChange("isPickupLocation", e.target.checked)}
                      className="w-4 h-4 accent-purple-600"
                    />
                    <span className="text-sm font-medium text-gray-700">Pickup Location</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isDefault}
                      onChange={(e) => handleChange("isDefault", e.target.checked)}
                      className="w-4 h-4 accent-purple-600"
                    />
                    <span className="text-sm font-medium text-gray-700">Set as Default</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => handleChange("isActive", e.target.checked)}
                      className="w-4 h-4 accent-purple-600"
                    />
                    <span className="text-sm font-medium text-gray-700">Active</span>
                  </label>
                </div>
              </div>

              {/* Footer */}
              <div className="flex justify-end gap-3 mt-6 pt-4 border-t">
                <button
                  type="button"
                  onClick={closeFormModal}
                  className="px-5 py-2.5 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-all font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className={`px-5 py-2.5 rounded-lg text-white font-semibold flex items-center gap-2 ${
                    saving
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-gradient-to-r from-purple-600 to-indigo-600 hover:shadow-lg"
                  }`}
                >
                  {saving ? (
                    <>
                      <FaSpinner className="animate-spin" /> Saving...
                    </>
                  ) : (
                    <>
                      <FaSave /> {editingId ? "Update Address" : "Add Address"}
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ============================================================ */}
      {/* VIEW MODAL (Using React Portal)                               */}
      {/* ============================================================ */}
      {showViewModal && selectedAddress && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative max-w-2xl w-full max-h-[90vh] bg-white rounded-2xl shadow-2xl overflow-hidden animate-scaleIn">
            <div className="flex justify-between items-center p-5 border-b bg-gradient-to-r from-purple-600 to-indigo-600">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <FaStore /> Address Details
              </h3>
              <button
                onClick={() => setShowViewModal(false)}
                className="text-white hover:bg-white/20 p-2 rounded-lg transition-all"
              >
                <FaTimes className="text-xl" />
              </button>
            </div>

            <div className="p-6 overflow-auto max-h-[calc(90vh-160px)] space-y-5">
              <div className="flex items-center gap-3 pb-4 border-b">
                <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-indigo-500 rounded-full flex items-center justify-center">
                  <FaBuilding className="text-white text-2xl" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-800">
                    {selectedAddress.label}
                  </h2>
                  <p className="text-gray-500 text-sm">{selectedAddress.companyName || selectedAddress.fullName}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <InfoRow icon={<FaUser />} label="Contact Person" value={selectedAddress.fullName} />
                <InfoRow icon={<FaPhone />} label="Mobile" value={selectedAddress.mobile} />
                <InfoRow icon={<FaPhone />} label="Alternate Mobile" value={selectedAddress.alternateMobile} />
                <InfoRow icon={<FaEnvelope />} label="Email" value={selectedAddress.email} />
                <InfoRow icon={<FaMapMarkerAlt />} label="Address Line 1" value={selectedAddress.addressLine1} />
                <InfoRow icon={<FaMapMarkerAlt />} label="Address Line 2" value={selectedAddress.addressLine2} />
                <InfoRow icon={<FaGlobe />} label="Landmark" value={selectedAddress.landmark} />
                <InfoRow icon={<FaGlobe />} label="City" value={selectedAddress.city} />
                <InfoRow icon={<FaGlobe />} label="State" value={selectedAddress.state} />
                <InfoRow icon={<FaIdCard />} label="Pincode" value={selectedAddress.pincode} />
                <InfoRow icon={<FaGlobe />} label="Country" value={selectedAddress.country} />
                <InfoRow icon={<FaClock />} label="Opening Hours" value={selectedAddress.openingHours} />
              </div>
            </div>

            <div className="p-4 border-t bg-gray-50 flex justify-end gap-3">
              <button
                onClick={() => setShowViewModal(false)}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-all"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setShowViewModal(false);
                  openEditModal(selectedAddress);
                }}
                className="px-4 py-2 bg-amber-500 text-white rounded-lg hover:bg-amber-600 transition-all flex items-center gap-2"
              >
                <FaEdit /> Edit
              </button>
              <button
                onClick={() => handleDelete(selectedAddress._id, selectedAddress.fullName)}
                className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-all flex items-center gap-2"
              >
                <FaTrash /> Delete
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scaleIn {
          from { transform: scale(0.95); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .animate-fadeIn { animation: fadeIn 0.2s ease-out; }
        .animate-scaleIn { animation: scaleIn 0.2s ease-out; }
      `}</style>
    </div>
  );
}

// Small helper for view modal
function InfoRow({ icon, label, value }) {
  return (
    <div className="bg-gray-50 rounded-xl p-3">
      <p className="text-[10px] text-gray-500 uppercase tracking-wide flex items-center gap-1">
        {icon} {label}
      </p>
      <p className="font-medium text-gray-800 mt-0.5 break-words">
        {value || "N/A"}
      </p>
    </div>
  );
}