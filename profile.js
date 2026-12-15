
/* =========================================
   LORHAN EMPLOYEE PROFILE
   SUPABASE CONFIGURATION
========================================= */

// Use your existing Supabase project credentials.

const SUPABASE_URL = "https://spugcjfgyhrxkdtefjdn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Ed2Ka1kGLbyjizQlfUyitw_TtXwGRpZ";

const PROFILE_BUCKET = "profile-pictures";


const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);


/* =========================================
   DOM ELEMENTS
========================================= */

const employeeIdInput = document.getElementById("employeeId");
const verifyBtn = document.getElementById("verifyBtn");
const profileFields = document.getElementById("profileFields");
const profileForm = document.getElementById("profileForm");

const messageBox = document.getElementById("messageBox");
const editIndicator = document.getElementById("editIndicator");

const profileImage = document.getElementById("profileImage");
const profilePreview = document.getElementById("profilePreview");

const identityName = document.getElementById("identityName");
const identityModule = document.getElementById("identityModule");
const displayEmployeeId = document.getElementById("displayEmployeeId");

const saveBtn = document.getElementById("saveBtn");

const fullName = document.getElementById("fullName");
const gender = document.getElementById("gender");
const dob = document.getElementById("dob");
const moduleField = document.getElementById("module");
const experience = document.getElementById("experience");

let verifiedEmployeeId = null;
let existingProfile = false;
let uploadedImageFile = null;
let currentProfileImage = null;

/* =========================================
   INITIALIZATION
========================================= */

document.addEventListener("DOMContentLoaded", () => {

    profileFields.disabled = true;

    dob.max = new Date().toISOString().split("T")[0];

    // Prevent a missing default image from breaking the UI.
    profilePreview.onerror = () => {
        profilePreview.onerror = null;
        profilePreview.src =
            "https://placehold.co/400x400/25232a/e5c16b?text=LORHAN";
    };

    verifyBtn.addEventListener("click", validateEmployee);

    employeeIdInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            validateEmployee();
        }
    });

    employeeIdInput.addEventListener("input", () => {
        if (verifiedEmployeeId) {
            resetProfile();
        }
    });

    profileImage.addEventListener("change", previewSelectedImage);

    profileForm.addEventListener("submit", saveProfile);

});

/* =========================================
   ENABLE / DISABLE PROFILE
========================================= */

function disableProfileFields() {
    profileFields.disabled = true;
    verifiedEmployeeId = null;
    existingProfile = false;
    uploadedImageFile = null;
    currentProfileImage = null;

    editIndicator.innerHTML =
        '<i class="bi bi-lock-fill"></i> LOCKED';

    editIndicator.classList.remove("unlocked");
}

function enableProfileFields() {
    profileFields.disabled = false;

    editIndicator.innerHTML =
        '<i class="bi bi-unlock-fill"></i> EDIT ENABLED';

    editIndicator.classList.add("unlocked");
}

function resetProfile() {

    disableProfileFields();

    profileForm.reset();

    identityName.textContent = "Your Identity";
    identityModule.textContent = "EMPLOYEE PROFILE";

    displayEmployeeId.textContent = "NOT VERIFIED";

    profilePreview.src =
        "images/default-profile.png";

    showMessage("", "");

    verifyBtn.innerHTML =
        'VERIFY <i class="bi bi-arrow-right"></i>';
}

/* =========================================
   MESSAGE DISPLAY
========================================= */

function showMessage(message, type) {

    messageBox.textContent = message;
    messageBox.className = "message-box";

    if (message) {
        messageBox.classList.add(type);
    }
}

/* =========================================
   EMPLOYEE ID VALIDATION
========================================= */

async function validateEmployee() {

    const employeeId = employeeIdInput.value.trim().toUpperCase();

    if (!employeeId) {
        resetProfile();
        showMessage("Please enter your Employee ID.", "error");
        employeeIdInput.focus();
        return;
    }

    disableProfileFields();
    showMessage("", "");

    verifyBtn.disabled = true;
    verifyBtn.textContent = "VERIFYING...";

    try {

        // Check employee master table.
        const { data: employee, error: employeeError } =
            await supabaseClient
                .from("employee_master")
                .select("employee_id, is_active")
                .eq("employee_id", employeeId)
                .maybeSingle();

        if (employeeError) {
            throw employeeError;
        }

        if (!employee) {
            showMessage(
                "Employee ID does not exist in Employee Master.",
                "error"
            );
            return;
        }

        if (employee.is_active !== true) {
            showMessage(
                "This employee account is inactive. Contact your administrator.",
                "error"
            );
            return;
        }

        // Employee verified.
        verifiedEmployeeId = employee.employee_id;

        displayEmployeeId.textContent = employee.employee_id;

        // Retrieve employee profile.
        const { data: profile, error: profileError } =
            await supabaseClient
                .from("employee_profiles")
                .select("*")
                .eq("employee_id", employee.employee_id)
                .maybeSingle();

        if (profileError) {
            throw profileError;
        }

        if (profile) {

            existingProfile = true;

            fullName.value = profile.full_name || "";
            gender.value = profile.gender || "";
            dob.value = profile.date_of_birth || "";
            moduleField.value = profile.module || "";
            experience.value = profile.experience ?? "";

            currentProfileImage = profile.profile_picture || null;

            if (currentProfileImage) {
                profilePreview.src = currentProfileImage;
            }

            identityName.textContent =
                profile.full_name || "Your Identity";

            identityModule.textContent =
                profile.module || "EMPLOYEE PROFILE";

            showMessage(
                "Employee verified. Your existing profile has been loaded.",
                "success"
            );

        } else {

            // Employee exists but profile has not been created.
            existingProfile = false;

            profileForm.reset();

            identityName.textContent = "Your Identity";
            identityModule.textContent = "EMPLOYEE PROFILE";

            profilePreview.src = "images/default-profile.png";

            showMessage(
                "Employee verified. No profile found. Please complete your details.",
                "success"
            );
        }

        enableProfileFields();

        verifyBtn.innerHTML =
            '<i class="bi bi-check-circle"></i> VERIFIED';

    } catch (error) {

        console.error("Employee verification error:", error);

        showMessage(
            "Unable to verify employee. Please check your connection and database permissions.",
            "error"
        );

    } finally {

        verifyBtn.disabled = false;

        if (!verifiedEmployeeId) {
            verifyBtn.innerHTML =
                'VERIFY <i class="bi bi-arrow-right"></i>';
        }
    }
}

/* =========================================
   PROFILE IMAGE PREVIEW
========================================= */

function previewSelectedImage(event) {

    const file = event.target.files[0];

    if (!file) return;

    if (!verifiedEmployeeId) {
        showMessage("Verify Employee ID first.", "error");
        profileImage.value = "";
        return;
    }

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
        showMessage(
            "Please upload a JPG, PNG or WEBP image.",
            "error"
        );
        profileImage.value = "";
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        showMessage(
            "Image size must be below 5 MB.",
            "error"
        );
        profileImage.value = "";
        return;
    }

    uploadedImageFile = file;

    const reader = new FileReader();

    reader.onload = event => {
        profilePreview.src = event.target.result;
    };

    reader.readAsDataURL(file);
}

/* =========================================
   UPLOAD IMAGE TO SUPABASE STORAGE
========================================= */


async function uploadProfileImage() {

    if (!uploadedImageFile) {
        return currentProfileImage;
    }

    const extension = uploadedImageFile.name
        .split(".")
        .pop()
        .toLowerCase();

    const filePath =
        `${verifiedEmployeeId}/${Date.now()}.${extension}`;

    console.log("Uploading image:", filePath);
    console.log("Image type:", uploadedImageFile.type);
    console.log("Image size:", uploadedImageFile.size);

    const { data, error } = await supabaseClient.storage
        .from("profile-pictures")
        .upload(filePath, uploadedImageFile, {
            cacheControl: "3600",
            upsert: false,
            contentType: uploadedImageFile.type
        });

    if (error) {
        console.error("SUPABASE STORAGE ERROR:", error);
        throw new Error(error.message);
    }

    const { data: publicData } = supabaseClient.storage
        .from("profile-pictures")
        .getPublicUrl(data.path);

    console.log("Uploaded successfully:", publicData.publicUrl);

    return publicData.publicUrl;
}


/* =========================================
   SAVE / UPDATE PROFILE
========================================= */

async function saveProfile(event) {

    event.preventDefault();

    if (!verifiedEmployeeId) {
        showMessage("Please verify your Employee ID first.", "error");
        return;
    }

    if (!profileForm.reportValidity()) {
        return;
    }

    saveBtn.disabled = true;
    saveBtn.innerHTML =
        '<span class="spinner-border spinner-border-sm"></span> SAVING...';

    try {

        // Upload image if a new one was selected.
        const imageUrl = await uploadProfileImage();

        const profileData = {
            employee_id: verifiedEmployeeId,
            full_name: fullName.value.trim(),
            gender: gender.value,
            date_of_birth: dob.value,
            module: moduleField.value,
            experience: Number(experience.value),
            profile_picture: imageUrl,
            updated_at: new Date().toISOString()
        };

        // Insert new profile or update existing profile.
        const { error } = await supabaseClient
            .from("employee_profiles")
            .upsert(profileData, {
                onConflict: "employee_id"
            });

        if (error) {
            throw error;
        }

        existingProfile = true;
        currentProfileImage = imageUrl;
        uploadedImageFile = null;
        profileImage.value = "";

        identityName.textContent = profileData.full_name;
        identityModule.textContent = profileData.module;

        showMessage(
            "Your profile has been saved successfully!",
            "success"
        );

    } catch (error) {

        console.error("Profile save error:", error);

        showMessage(
            "Unable to save profile: " + error.message,
            "error"
        );

    } finally {

        saveBtn.disabled = false;

        saveBtn.innerHTML =
            '<i class="bi bi-check2-circle"></i> UPDATE PROFILE';
    }
}
