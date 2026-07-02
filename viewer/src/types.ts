// viewer が扱うスキーマデータの型。
// 形の正は schema.schema.json。ここは描画に必要な範囲を写した viewer ローカル型。
export type GoType =
  | 'bool' | 'string' | 'int' | 'int8' | 'int16' | 'int32' | 'int64'
  | 'uint' | 'uint8' | 'uint16' | 'uint32' | 'uint64' | 'uintptr'
  | 'byte' | 'rune' | 'float32' | 'float64' | 'complex64' | 'complex128'
  | 'time' | 'any';

export type Shape = GoType | ShapeObject | ShapeArray;
export interface ShapeObject {
  [field: string]: Shape;
}
export type ShapeArray = [Shape];

export type Bodies = Record<string, Shape>;

export interface RestService {
  driveType: 'request';
  apiStyle: 'rest';
  title: string;
  summary: string;
  path: string;
  method: string;
  headers?: Record<string, string>;
  request?: Shape;
  response?: Bodies;
}

export interface GraphQLService {
  driveType: 'request';
  apiStyle: 'graphql';
  title: string;
  summary: string;
  operation: string;
  document: string | string[];
}

export interface GrpcService {
  driveType: 'request';
  apiStyle: 'grpc';
  title: string;
  summary: string;
  service: string;
  rpc: string;
  streaming?: string;
  request?: Shape;
  response?: Bodies;
}

export type RequestService = RestService | GraphQLService | GrpcService;

export interface MessageService {
  driveType: 'message';
  transport: string;
  title: string;
  summary: string;
  message: Shape;
}

export interface CronService {
  driveType: 'cron';
  title: string;
  summary: string;
  cron: string;
}

export interface IntervalService {
  driveType: 'interval';
  title: string;
  summary: string;
  intervalMs: number;
}

export type Service = RequestService | MessageService | CronService | IntervalService;

export interface Application {
  name: string;
  summary: string;
  handlers: Record<string, Service>;
}

export interface Schema {
  title: string;
  summary: string;
  applications: Application[];
}
