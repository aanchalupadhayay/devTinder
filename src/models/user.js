import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
    firstName: {
        type: String,
        required: true,
        minLength: 4,
        maxLength: 50
    },
    lastName: {
        type: String,
        required: true
    },
    emailId: {
        type: String,
        required: true,
        lowercase: true,
        unique: true,
        trim: true
        
    },
    password: {
        type: String,
        required: true
    },
    age: {
        type: Number,
        min: 18
    },
    gender: {
        type: String,
        Validate(value){
            if(!["male", "female", "others"].includes(value))
            {
                throw new Error ("Gender data not valid");
            }
            
        }
    },
    photoUrl: {
        type: String
    },
    about: {
        type: String,
        default: " default about of the user"
    },
    skills: {
        type: [String]
    }
});

export const User = mongoose.model("User", userSchema);
