import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'stakers', timestamps: true })
export class Staker {
  @Prop({ required: true })
  account: string;

  @Prop({ required: true })
  type: string;

  @Prop({ required: true })
  eraIndex: number;

  @Prop({ required: true })
  totalStake: string;

  @Prop({ required: true })
  validatorStash: string;
}

export type StakerDocument = Staker & Document;

export const StakerSchema = SchemaFactory.createForClass(Staker);

StakerSchema.index({
  account: 1,
  type: 1,
  eraIndex: 1,
});
