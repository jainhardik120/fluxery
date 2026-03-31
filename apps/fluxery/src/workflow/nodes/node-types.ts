export enum NodeType {
  SumArrayElements = 'sum-array-elements',
  GreaterThan = 'greater-than',
  SubtractNumbers = 'subtract-numbers',
  CurrentDate = 'current-date',
  CustomInput = 'custom-input',
  GenerateTicket = 'generate-ticket',
  RunCode = 'run-code',
  JsonEmail = 'json-email',
  SendEmail = 'send-email',
  SpreadObject = 'spread-object',
  CombineObject = 'combine-object',
  MergeAny = 'merge-any',
}

export enum NodeCategory {
  Aggregation = 'Array Operations',
  Condition = 'Conditionals',
  Math = 'Arithmetic',
  Date = 'Date & Time',
  Custom = 'Custom',
  Email = 'Email',
}
