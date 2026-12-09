
/* ============================================
   EMPLOYEE MASTER - SUPABASE INTEGRATION
   ============================================ */

// 1. SUPABASE CONFIGURATION

const SUPABASE_URL = "https://spugcjfgyhrxkdtefjdn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Ed2Ka1kGLbyjizQlfUyitw_TtXwGRpZ";



const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);

// 2. GLOBAL VARIABLES
let employees = [];
let editingEmployeeId = null;
let deletingEmployeeId = null;


// 3. DOM ELEMENT SHORTCUT
const $ = (id) => document.getElementById(id);


// 4. INITIALIZE PAGE
document.addEventListener("DOMContentLoaded", async () => {

    attachEventListeners();

    await loadEmployees();

});


// 5. ATTACH BUTTON EVENTS
function attachEventListeners() {

    $("addEmployeeBtn").addEventListener("click", openAddModal);

    $("closeModalBtn").addEventListener("click", closeEmployeeModal);

    $("cancelModalBtn").addEventListener("click", closeEmployeeModal);

    $("employeeForm").addEventListener("submit", saveEmployee);

    $("refreshBtn").addEventListener("click", loadEmployees);

    $("searchInput").addEventListener("input", renderEmployees);

    $("statusFilter").addEventListener("change", renderEmployees);

    $("cancelDeleteBtn").addEventListener("click", closeDeleteModal);

    $("confirmDeleteBtn").addEventListener("click", deleteEmployee);

}


// 6. LOAD EMPLOYEES FROM SUPABASE
async function loadEmployees() {

    try {

        $("employeeTableBody").innerHTML = `
            <tr>
                <td colspan="6">Loading employee records...</td>
            </tr>
        `;

        const { data, error } = await supabaseClient
            .from("employee_master")
            .select("*")
            .order("created_at", { ascending: false });

        if (error) {
            throw error;
        }

        employees = data || [];

        updateDashboard();

        renderEmployees();

    } catch (error) {

        console.error("Load employees error:", error);

        showNotification(
            error.message || "Unable to load employee records.",
            "error"
        );

        $("employeeTableBody").innerHTML = `
            <tr>
                <td colspan="6">Unable to load employee records.</td>
            </tr>
        `;

    }

}


// 7. UPDATE DASHBOARD COUNTS
function updateDashboard() {

    const total = employees.length;

    const active = employees.filter(
        employee => employee.is_active === true
    ).length;

    const assessment = employees.filter(
        employee => employee.access_type === "ASSESSMENT_ONLY"
    ).length;

    $("totalCount").textContent = total;

    $("activeCount").textContent = active;

    $("assessmentCount").textContent = assessment;

}


// 8. DISPLAY EMPLOYEE RECORDS
function renderEmployees() {

    const searchValue = $("searchInput").value
        .trim()
        .toLowerCase();

    const statusValue = $("statusFilter").value;

    let filteredEmployees = employees.filter(employee => {

        const matchesSearch =
            (employee.employee_id || "")
                .toLowerCase()
                .includes(searchValue) ||

            (employee.email_id || "")
                .toLowerCase()
                .includes(searchValue);

        let matchesStatus = true;

        if (statusValue === "ACTIVE") {
            matchesStatus = employee.is_active === true;
        }

        if (statusValue === "INACTIVE") {
            matchesStatus = employee.is_active === false;
        }

        return matchesSearch && matchesStatus;

    });

    const tbody = $("employeeTableBody");

    tbody.innerHTML = "";

    if (filteredEmployees.length === 0) {

        tbody.innerHTML = `
            <tr>
                <td colspan="6">No employee records found.</td>
            </tr>
        `;

        $("recordSummary").textContent = "0 records";

        return;

    }

    filteredEmployees.forEach(employee => {

        const row = document.createElement("tr");

        const statusClass = employee.is_active
            ? "active"
            : "inactive";

        const statusText = employee.is_active
            ? "Active"
            : "Inactive";

        const accessText = employee.access_type === "EMPLOYEE"
            ? "Employee"
            : "Assessment Only";

        row.innerHTML = `
            <td>${escapeHTML(employee.employee_id)}</td>

            <td>${escapeHTML(employee.email_id)}</td>

            <td>${accessText}</td>

            <td>
                <span class="status-badge ${statusClass}">
                    ${statusText}
                </span>
            </td>

            <td>
                ${formatDate(employee.created_at)}
            </td>

            <td>
                <button
                    class="action-btn edit-btn"
                    data-action="edit"
                    data-id="${employee.id}">
                    Edit
                </button>

                <button
                    class="action-btn delete-btn"
                    data-action="delete"
                    data-id="${employee.id}">
                    Delete
                </button>
            </td>
        `;

        tbody.appendChild(row);

    });

    // Attach edit and delete events
    tbody.querySelectorAll("[data-action]").forEach(button => {

        button.addEventListener("click", () => {

            const employeeId = button.dataset.id;

            if (button.dataset.action === "edit") {
                openEditModal(employeeId);
            }

            if (button.dataset.action === "delete") {
                openDeleteModal(employeeId);
            }

        });

    });

    $("recordSummary").textContent =
        `${filteredEmployees.length} records`;

}


// 9. OPEN ADD EMPLOYEE MODAL
function openAddModal() {

    editingEmployeeId = null;

    $("employeeForm").reset();

    $("recordId").value = "";

    $("modalTitle").textContent = "Add Employee";

    $("saveEmployeeBtn").textContent = "Save Employee";

    $("isActive").checked = true;

    $("employeeModal").classList.add("show");

}


// 10. OPEN EDIT EMPLOYEE MODAL
function openEditModal(id) {

    const employee = employees.find(
        item => String(item.id) === String(id)
    );

    if (!employee) {
        showNotification("Employee record not found.", "error");
        return;
    }

    editingEmployeeId = employee.id;

    $("recordId").value = employee.id;

    $("employeeId").value = employee.employee_id;

    $("emailId").value = employee.email_id;

    $("accessType").value = employee.access_type;

    $("isActive").checked = employee.is_active;

    $("modalTitle").textContent = "Edit Employee";

    $("saveEmployeeBtn").textContent = "Update Employee";

    $("employeeModal").classList.add("show");

}


// 11. CLOSE EMPLOYEE MODAL
function closeEmployeeModal() {

    $("employeeModal").classList.remove("show");

    $("employeeForm").reset();

    editingEmployeeId = null;

}


// 12. VALIDATE EMPLOYEE DETAILS
function validateEmployee(employeeId, emailId) {

    if (!employeeId || !emailId) {

        showNotification(
            "Employee ID and Email ID are required.",
            "error"
        );

        return false;

    }

    const emailPattern = /^[a-zA-Z0-9._%+-]+@lorhan\.com$/i;

    if (!emailPattern.test(emailId)) {

        showNotification(
            "Email ID must end with @lorhan.com.",
            "error"
        );

        return false;

    }

    return true;

}


// 13. SAVE OR UPDATE EMPLOYEE
async function saveEmployee(event) {

    event.preventDefault();

    const employeeId = $("employeeId").value
        .trim()
        .toUpperCase();

    const emailId = $("emailId").value
        .trim()
        .toLowerCase();

    const accessType = $("accessType").value;

    const isActive = $("isActive").checked;

    if (!validateEmployee(employeeId, emailId)) {
        return;
    }

    // Check duplicate employee ID or email
    const duplicate = employees.find(employee => {

        const isSameRecord =
            String(employee.id) === String(editingEmployeeId);

        if (isSameRecord) {
            return false;
        }

        return (
            employee.employee_id.toLowerCase() === employeeId.toLowerCase() ||
            employee.email_id.toLowerCase() === emailId.toLowerCase()
        );

    });

    if (duplicate) {

        showNotification(
            "Employee ID or Email ID already exists.",
            "error"
        );

        return;

    }

    const employeeData = {

        employee_id: employeeId,

        email_id: emailId,

        access_type: accessType,

        is_active: isActive,

        updated_at: new Date().toISOString()

    };

    try {

        $("saveEmployeeBtn").disabled = true;

        $("saveEmployeeBtn").textContent = "Saving...";

        let result;

        if (editingEmployeeId) {

            // UPDATE EMPLOYEE
            result = await supabaseClient
                .from("employee_master")
                .update(employeeData)
                .eq("id", editingEmployeeId);

        } else {

            // INSERT EMPLOYEE
            employeeData.created_at = new Date().toISOString();

            result = await supabaseClient
                .from("employee_master")
                .insert([employeeData]);

        }

        if (result.error) {
            throw result.error;
        }

        closeEmployeeModal();

        showNotification(
            editingEmployeeId
                ? "Employee updated successfully."
                : "Employee added successfully.",
            "success"
        );

        await loadEmployees();

    } catch (error) {

        console.error("Save employee error:", error);

        showNotification(
            error.message || "Unable to save employee.",
            "error"
        );

    } finally {

        $("saveEmployeeBtn").disabled = false;

        $("saveEmployeeBtn").textContent =
            editingEmployeeId ? "Update Employee" : "Save Employee";

    }

}


// 14. OPEN DELETE CONFIRMATION
function openDeleteModal(id) {

    const employee = employees.find(
        item => String(item.id) === String(id)
    );

    if (!employee) {
        return;
    }

    deletingEmployeeId = employee.id;

    $("deleteMessage").textContent =
        `Are you sure you want to delete ${employee.employee_id} (${employee.email_id})?`;

    $("deleteModal").classList.add("show");

}


// 15. CLOSE DELETE MODAL
function closeDeleteModal() {

    $("deleteModal").classList.remove("show");

    deletingEmployeeId = null;

}


// 16. DELETE EMPLOYEE
async function deleteEmployee() {

    if (!deletingEmployeeId) {
        return;
    }

    try {

        $("confirmDeleteBtn").disabled = true;

        $("confirmDeleteBtn").textContent = "Deleting...";

        const { error } = await supabaseClient
            .from("employee_master")
            .delete()
            .eq("id", deletingEmployeeId);

        if (error) {
            throw error;
        }

        closeDeleteModal();

        showNotification(
            "Employee deleted successfully.",
            "success"
        );

        await loadEmployees();

    } catch (error) {

        console.error("Delete employee error:", error);

        showNotification(
            error.message || "Unable to delete employee.",
            "error"
        );

    } finally {

        $("confirmDeleteBtn").disabled = false;

        $("confirmDeleteBtn").textContent = "Delete";

    }

}


// 17. SHOW NOTIFICATION
function showNotification(message, type = "success") {

    const notification = $("notification");

    notification.textContent = message;

    notification.className = `notification ${type}`;

    notification.classList.add("show");

    setTimeout(() => {

        notification.classList.remove("show");

    }, 3500);

}


// 18. FORMAT DATE
function formatDate(dateValue) {

    if (!dateValue) {
        return "-";
    }

    return new Date(dateValue).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });

}


// 19. PREVENT HTML INJECTION IN TABLE TEXT
function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];

    });

}


/* =================================
   ADMIN SIGN OUT
================================= */

document.getElementById("signOutBtn")
    .addEventListener("click", async function () {

        const confirmLogout = confirm(
            "Are you sure you want to sign out?"
        );

        if (!confirmLogout) return;

        const signOutBtn = this;

        signOutBtn.disabled = true;
        signOutBtn.innerHTML =
            '<i class="bi bi-arrow-repeat"></i> Signing out...';

        try {

            // Clear Supabase login session
            const { error } = await supabaseClient.auth.signOut();

            if (error) {
                throw error;
            }

            // Redirect to welcome page
            window.location.replace("welcome.html");

        } catch (error) {

            alert("Unable to sign out: " + error.message);

            signOutBtn.disabled = false;
            signOutBtn.innerHTML =
                '<i class="bi bi-box-arrow-right"></i><span>Sign Out</span>';

        }

    });

