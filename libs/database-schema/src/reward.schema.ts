import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'rewards', timestamps: true })
export class Reward {
  @Prop({ required: true })
  currentEraIndex: number;

  @Prop({ required: true })
  totalReward: string;
}

export type RewardDocument = Reward & Document;

export const RewardSchema = SchemaFactory.createForClass(Reward);

RewardSchema.index({
  eraIndex: 1,
});
