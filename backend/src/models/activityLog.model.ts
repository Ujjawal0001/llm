import mongoose, { type Document, type Model, Schema, type Types } from 'mongoose';

export interface IActivityLog {
  organizationId: Types.ObjectId;
  actorUserId?: Types.ObjectId;
  actorName: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  summary: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ActivityLogDocument extends IActivityLog, Document {}

const activityLogSchema = new Schema<ActivityLogDocument>(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    actorUserId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    actorName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    resourceType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    resourceId: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    summary: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
  },
  {
    timestamps: true,
    collection: 'activity_logs',
  },
);

activityLogSchema.index({ organizationId: 1, createdAt: -1 });

export const ActivityLogModel: Model<ActivityLogDocument> =
  (mongoose.models.ActivityLog as Model<ActivityLogDocument> | undefined) ??
  mongoose.model<ActivityLogDocument>('ActivityLog', activityLogSchema);
