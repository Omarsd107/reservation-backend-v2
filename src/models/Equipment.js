import mongoose from "mongoose";

const equipmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: String,
    capacity: { type: Number, default: 1 },
    location: String,
    status: {
      type: String,
      enum: ["available", "maintenance", "out"],
      default: "available",
    },
    photoUrl: String,
  },
  { timestamps: true }
);

export default mongoose.model("Equipment", equipmentSchema);
