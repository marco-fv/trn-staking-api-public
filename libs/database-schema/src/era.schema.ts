import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'eras', timestamps: true })
export class Era {
  @Prop({ required: true })
  eraIndex: number;

  @Prop({ required: true })
  startBlock: number;

  @Prop({ required: true })
  endBlock: number;
}

export type EraDocument = Era & Document;

export const EraSchema = SchemaFactory.createForClass(Era);

EraSchema.index(
  {
    eraIndex: 1,
    startBlock: 1,
    endBlock: 1,
  },
  { unique: true }
);