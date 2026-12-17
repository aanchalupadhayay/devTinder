import validator from "validator";

export const validateSignUpData = (req) => {
    const { firstName,
        lastName, emailId, password } = req.body;
    if (!firstName || !lastName) {
        throw new Error("name is required");
    }
    else if (firstName.length < 4 || firstName.length > 50) {
        throw new Error("length of name shpould be 4-50");
    }
    else if (!validator.isEmail(emailId)) {
        throw new Error("email not valid");
    }
    else if (!validator.isStrongPassword(password)) {
        throw new Error("password not strong");
    }

}

export const validateEditProfileData = (req) => {
    const allowedEditFields = [
        "firstName",
        "lastname",
        "EmailId",
        "age",
        "photourl",
        "gender",
        "about",
        "skills"
    ];

    const isEditAllowed = Object.keys(req.body).every((key) =>
        allowedEditFields.includes(key));

    return isEditAllowed;
}