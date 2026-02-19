export enum NodeType {
  CronTrigger = 'trigger-cron',
  EventTrigger = 'trigger-event',
  HttpTrigger = 'trigger-http',
  ManualTrigger = 'trigger-manual',
  SumArrayElements = 'sum-array-elements',
  GreaterThan = 'greater-than',
  SubtractNumbers = 'subtract-numbers',
  CurrentDate = 'current-date',
  CustomInput = 'custom-input',
  GenerateTicket = 'generate-ticket',
  RunCode = 'run-code',
  SpreadObject = 'spread-object',
  CombineObject = 'combine-object',
  MergeAny = 'merge-any',
}

export enum NodeCategory {
  Trigger = 'trigger',
  Aggregation = 'aggregation',
  Condition = 'condition',
  Math = 'math',
  Date = 'date',
  Custom = 'custom',
}
