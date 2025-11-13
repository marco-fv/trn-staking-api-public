import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'reward-circle', timestamps: true })
export class RewardCircle {
  @Prop({ required: true })
  currentEraIndex: number;

  @Prop({ required: true })
  startEraIndex: number;

  @Prop()
  endEraIndex?: number;

  @Prop({ required: true })
  startBlock: number;

  @Prop()
  endBlock?: number;

  @Prop({ required: true, default: false })
  finished: boolean;
}

export type RewardCircleDocument = RewardCircle & Document;

export const RewardCircleSchema = SchemaFactory.createForClass(RewardCircle);
