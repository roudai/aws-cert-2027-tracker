// AWS 2027 Certification Roadmap & Exam Domain Data
// Based on user's current certifications as of 2026-12-23

window.AWS_DATA = {
  saaExpiryDate: "2027-09-14",

  cloudtech: {
    defaultUrl: "https://kws-cloud-tech.com/",
    studyPresets: [
      "CloudTech 問題集（通常演習）",
      "CloudTech 問題集（誤答復習）",
      "CloudTech 動画講義・解説",
      "CloudTech 模擬試験",
      "AWS Skill Builder / 公式ドキュメント"
    ],
    mockPresets: [
      "CloudTech 模擬試験",
      "CloudTech 分野別まとめテスト",
      "AWS Skill Builder Official Practice"
    ]
  },

  heldCertifications: [
    {
      id: "ai-business-strategist",
      name: "AWS Certified AI Business Strategist",
      tier: "Business",
      expiry: "2029-11-01",
      note: "Early Adopterバッジ保有 (発行日: 2026-11-01)"
    },
    {
      id: "clf",
      name: "AWS Certified Cloud Practitioner",
      tier: "Foundational",
      expiry: "2029-11-08",
      note: ""
    },
    {
      id: "aif",
      name: "AWS Certified AI Practitioner",
      tier: "Foundational",
      expiry: "2028-10-04",
      note: ""
    },
    {
      id: "mla",
      name: "AWS Certified Machine Learning Engineer – Associate",
      tier: "Associate",
      expiry: "2028-10-04",
      note: ""
    },
    {
      id: "saa-current",
      name: "AWS Certified Solutions Architect – Associate",
      tier: "Associate",
      expiry: "2027-09-14",
      highlight: true,
      note: "2027年9月14日に期限切れ → 期限切れ直後に再取得＆SAP連続受験"
    },
    {
      id: "dea",
      name: "AWS Certified Data Engineer – Associate",
      tier: "Associate",
      expiry: "2029-10-17",
      note: ""
    },
    {
      id: "dva",
      name: "AWS Certified Developer – Associate",
      tier: "Associate",
      expiry: "2029-07-04",
      note: ""
    },
    {
      id: "soa",
      name: "AWS Certified CloudOps Engineer – Associate",
      tier: "Associate",
      expiry: "2029-11-08",
      note: ""
    }
  ],

  targetExams: [
    {
      id: "aip-c01",
      order: 1,
      code: "AIP-C01",
      shortName: "GenAI Dev Pro",
      name: "AWS Certified Generative AI Developer – Professional",
      tier: "Professional",
      color: "#a855f7",
      startDate: "2026-12-23",
      targetDate: "2027-03-06",
      targetHours: 80,
      passingScore: 750,
      maxScore: 1000,
      questions: 75,
      timeMinutes: 180,
      feeUsd: 300,
      cloudtechDefault: { totalQuestions: 322, targetLaps: 3, url: "https://kws-cloud-tech.com/lessons/aip/", tip: "全322問・12/23スタート(73日間)。年末年始に1周目を先行スタートして、2〜3周目＆公式Skill Builder補完で3/6(土)に余裕を持って突破。" },
      synergy: "2026年秋に取得済みのAI Practitioner / MLA / AI Business Strategist / DVAの勢いをそのまま活かせる。ここで学ぶBedrock・RAG・Guardrailsは最終ボスSAP-C03 Domain 1にも直結。",
      domains: [
        {
          id: "aip-d1",
          name: "Domain 1: 基盤モデル統合・データ管理・コンプライアンス",
          weight: 31,
          tasks: [
            "Well-Architected Generative AI Lensに基づく設計パターン整理",
            "Amazon Bedrockでの基盤モデル(FM)選定・クロスリージョン推論・ベンチマーク比較",
            "RAGパイプライン設計（Knowledge Bases / OpenSearch / Aurora pgvector / チャンキング戦略）",
            "ファインチューニング・継続的事前学習（Bedrock / SageMaker）の使い分け",
            "プロンプトエンジニアリング高度手法・Prompt Flows・再利用可能テンプレート"
          ]
        },
        {
          id: "aip-d2",
          name: "Domain 2: 実装とアプリケーション統合",
          weight: 26,
          tasks: [
            "Lambda / API Gateway / SQS / SNS を使ったGenAIアプリ統合とストリーミング応答",
            "Amazon Bedrock Agents & Step FunctionsによるAgentic AIワークフロー設計",
            "会話メモリ・コンテキストウィンドウ管理・マルチモーダル処理の実装パターン",
            "AWS SDKを用いたエラーハンドリング・リトライ・スロットリング対策"
          ]
        },
        {
          id: "aip-d3",
          name: "Domain 3: AIセーフティ・セキュリティ・ガバナンス",
          weight: 20,
          tasks: [
            "Amazon Bedrock Guardrails（有害コンテンツ制御・プロンプトインジェクション対策・PIIマスク）",
            "IAM最小権限・KMS暗号化・VPCエンドポイント(PrivateLink)での閉域推論構成",
            "データレジデンシー・モデル入力データの非学習保証・責任あるAIガバナンス"
          ]
        },
        {
          id: "aip-d4",
          name: "Domain 4: 運用効率とコスト最適化",
          weight: 12,
          tasks: [
            "オンデマンド vs プロビジョンドスループット・トークン最適化の判断基準",
            "セマンティックキャッシュ・プロンプトキャッシングによるレイテンシ＆コスト削減",
            "マルチリージョンフェイルオーバーとサーキットブレーカー設計"
          ]
        },
        {
          id: "aip-d5",
          name: "Domain 5: テスト・評価・トラブルシューティング",
          weight: 11,
          tasks: [
            "Bedrock Model Evaluation（自動評価・LLM-as-a-Judge・ヒューマンインザループ）",
            "CloudWatch / X-Rayによるレイテンシ・エラー率・RAG検索精度の監視とデバッグ",
            "公式模擬試験・問題集で750点以上を安定取得"
          ]
        }
      ]
    },
    {
      id: "dop-c02",
      order: 2,
      code: "DOP-C02",
      shortName: "DevOps Pro",
      name: "AWS Certified DevOps Engineer – Professional",
      tier: "Professional",
      color: "#3b82f6",
      startDate: "2027-03-08",
      targetDate: "2027-05-22",
      targetHours: 110,
      passingScore: 750,
      maxScore: 1000,
      questions: 75,
      timeMinutes: 180,
      feeUsd: 300,
      cloudtechDefault: { totalQuestions: 452, targetLaps: 3, url: "https://kws-cloud-tech.com/lessons/dop/", tip: "全452問。1周目(約38日・1日12問ペース)→2周目(22日)→3周目仕上げ(16日)でGW明け〜5月下旬に突破。" },
      synergy: "保有済みのDVA & CloudOps Associateの直系上位資格。CI/CD・IaC・監視・自動修復・Organizationsガバナンスを固めることで、次のSCS-C03と最終SAP-C03の運用領域(20%)が一気に楽になる。",
      domains: [
        {
          id: "dop-d1",
          name: "Domain 1: SDLCの自動化",
          weight: 22,
          tasks: [
            "CodePipeline / CodeBuild / CodeDeploy / CodeArtifactのクロスアカウントCI/CD構築",
            "Blue/Green・Canary・Linear・Rollingデプロイ戦略（ECS / Lambda / EC2）",
            "自動テスト・静的解析・デプロイ承認ゲートとロールバック設計"
          ]
        },
        {
          id: "dop-d2",
          name: "Domain 2: 構成管理とIaC",
          weight: 17,
          tasks: [
            "CloudFormation（StackSets・ドリフト検出・Nested Stacks・Custom Resources）",
            "AWS CDK / AWS SAM / Service Catalogによるマルチアカウント標準化",
            "AWS Systems Manager（Patch Manager・State Manager・Automation・Parameter Store）"
          ]
        },
        {
          id: "dop-d3",
          name: "Domain 3: 耐障害性の高いクラウドソリューション",
          weight: 15,
          tasks: [
            "マルチAZ / マルチリージョン高可用性設計（Route 53・ALB・Auto Scaling）",
            "DR戦略のRPO/RTO設計（Backup & Restore / Pilot Light / Warm Standby / Active-Active）",
            "データベースのフェイルオーバー・レプリケーション（Aurora Global / DynamoDB Global Tables）"
          ]
        },
        {
          id: "dop-d4",
          name: "Domain 4: モニタリングとロギング",
          weight: 15,
          tasks: [
            "CloudWatch Logs（サブスクリプションフィルター・Metric Streams・Logs Insights）",
            "CloudTrail・VPCフローログ・OpenSearch Serviceによる集中ログ分析基盤",
            "カスタムメトリクス・複合アラーム・AWS X-Ray分散トレーシング"
          ]
        },
        {
          id: "dop-d5",
          name: "Domain 5: インシデントおよびイベントレスポンス",
          weight: 14,
          tasks: [
            "EventBridge + Lambda / Systems Manager Automationによる自動修復ワークフロー",
            "Health Dashboard・GuardDuty・Configイベントの集約と自動通知",
            "障害切り分け・SQS DLQ・リトライ設計"
          ]
        },
        {
          id: "dop-d6",
          name: "Domain 6: セキュリティとコンプライアンス",
          weight: 17,
          tasks: [
            "AWS Organizations・SCP・Control Tower・IAMロール委任によるマルチアカウント統制",
            "AWS Config Rules・Inspector・Security Hub・Secrets Managerによる継続的準拠",
            "公式模擬試験・問題集で750点以上を安定取得"
          ]
        }
      ]
    },
    {
      id: "scs-c03",
      order: 3,
      code: "SCS-C03",
      shortName: "Security Specialty",
      name: "AWS Certified Security – Specialty",
      tier: "Specialty",
      color: "#ef4444",
      startDate: "2027-05-24",
      targetDate: "2027-07-31",
      targetHours: 105,
      passingScore: 750,
      maxScore: 1000,
      questions: 65,
      timeMinutes: 170,
      feeUsd: 300,
      cloudtechDefault: { totalQuestions: 448, targetLaps: 3, url: "https://kws-cloud-tech.com/lessons/scs/", tip: "全448問。DOP-C02 Domain 6と重複が多いため7月末までに突破可能。1周目(約35日・1日13問)→2〜3周目(34日)＋SCS-C03新領域補強。" },
      synergy: "新バージョンSCS-C03対応。DOP-C02 Domain 6と重複が大きく効率的。SAA期限切れ(9/14)直前の9月上旬までに合格しておくと、直後のSAA & SAP(セキュリティ配点25%)が圧倒的に有利になる。",
      domains: [
        {
          id: "scs-d1",
          name: "Domain 1: 脅威検出 (Detection)",
          weight: 16,
          tasks: [
            "GuardDuty・Security Hub・Detective・Macieの組織全体への委任管理と検知設計",
            "CloudTrail（証跡の改ざん防止・組織証跡・Lake）・VPCフローログ・DNSクエリログ分析",
            "EventBridgeとLambdaによる異常検知アラートパイプライン"
          ]
        },
        {
          id: "scs-d2",
          name: "Domain 2: インシデントレスポンス",
          weight: 14,
          tasks: [
            "侵害されたEC2インスタンス・IAM認証情報の隔離・フォレンジック手順（スナップショット・メモリ保全）",
            "Systems Manager Automation / Lambdaによる自動封じ込めと復旧ランブック",
            "AWS Security Incident Response・プレイブック設計と事前準備"
          ]
        },
        {
          id: "scs-d3",
          name: "Domain 3: インフラストラクチャセキュリティ",
          weight: 18,
          tasks: [
            "エッジ保護（CloudFront・WAF・Shield Advanced・Route 53 DNSSEC）",
            "VPCネットワーク分離（AWS Network Firewall・SG/NACL・PrivateLink・Verified Access）",
            "EC2 / コンテナ / サーバーレスのワークロード保護とInspector脆弱性管理"
          ]
        },
        {
          id: "scs-d4",
          name: "Domain 4: IAM (Identity and Access Management)",
          weight: 20,
          tasks: [
            "IAMポリシー評価ロジック完全理解（SCP・Permissions Boundary・Session Policy・リソースベースポリシー）",
            "IAM Identity Center・SAML/OIDCフェデレーション・STS AssumeRole・IAM Roles Anywhere",
            "IAM Access Analyzerによる外部共有検出と最小権限の自動生成"
          ]
        },
        {
          id: "scs-d5",
          name: "Domain 5: データ保護",
          weight: 18,
          tasks: [
            "AWS KMS（キーポリシー・グラント・マルチリージョンキー・インポートキー・ローテーション）",
            "CloudHSM・ACM・Secrets Manager・S3暗号化(SSE-S3/KMS/C)とバケットポリシー",
            "保管中・転送中暗号化・TLS終端・データ分類とDLP（Macie）"
          ]
        },
        {
          id: "scs-d6",
          name: "Domain 6: セキュリティ基盤とガバナンス",
          weight: 14,
          tasks: [
            "AWS Organizations・Control Tower・SCP/RCP（リソースコントロールポリシー）設計",
            "AWS Config・Audit Manager・Artifact・Trusted Advisorによるコンプライアンス統制",
            "公式模擬試験・問題集で750点以上を安定取得"
          ]
        }
      ]
    },
    {
      id: "saa-c03",
      order: 4,
      code: "SAA-C03",
      shortName: "SA Associate (再取得)",
      name: "AWS Certified Solutions Architect – Associate (再取得)",
      tier: "Associate",
      color: "#06b6d4",
      startDate: "2027-08-02",
      targetDate: "2027-09-18",
      targetHours: 70,
      passingScore: 720,
      maxScore: 1000,
      questions: 65,
      timeMinutes: 130,
      feeUsd: 150,
      cloudtechDefault: { totalQuestions: 563, targetLaps: 2, url: "https://kws-cloud-tech.com/lessons/saa/", tip: "全563問。8月頭から先行学習して9/14(火)の期限切れを待ち、直後の9/18(土)に即回収！既取得＆Pro×2後なので1日18〜20問ペースで高速周回可能。" },
      synergy: "2027年9月14日(火)の有効期限切れを待って直後の9月18日(土)に再取得！8月から先行して563問を仕上げておくことで、9/20からSAP-C03(800問)に丸3ヶ月を割ける理想配分になる。",
      domains: [
        {
          id: "saa-d1",
          name: "Domain 1: セキュアなアーキテクチャの設計",
          weight: 30,
          tasks: [
            "SCS-C03知識のSAAレベル出題形式への落とし込み（IAM / VPC / KMS / WAF）",
            "マルチアカウント・VPCエンドポイント・セキュアなアプリ間通信の復習"
          ]
        },
        {
          id: "saa-d2",
          name: "Domain 2: 弾力性に優れたアーキテクチャの設計",
          weight: 26,
          tasks: [
            "疎結合設計（SQS / SNS / EventBridge / Step Functions）とスケーリング復習",
            "マルチAZ / マルチリージョン・RDS/Aurora/DynamoDBの耐障害性パターン"
          ]
        },
        {
          id: "saa-d3",
          name: "Domain 3: 高パフォーマンスなアーキテクチャの設計",
          weight: 24,
          tasks: [
            "ストレージ選定（EBS / EFS / FSx / S3ストレージクラス）とキャッシング（CloudFront / ElastiCache / DAX）",
            "コンピュート・DB・ネットワーク最適化（Global Accelerator / Direct Connect / Transit Gateway）"
          ]
        },
        {
          id: "saa-d4",
          name: "Domain 4: コストを最適化したアーキテクチャの設計",
          weight: 20,
          tasks: [
            "購入オプション（RI / Savings Plans / Spot）・データ転送料金・S3ライフサイクルの最適解",
            "SAA模擬試験2〜3回分で800点以上を確認 → 期限切れ後すぐに受験！"
          ]
        }
      ]
    },
    {
      id: "sap-c03",
      order: 5,
      code: "SAP-C03",
      shortName: "SA Pro (最終目標)",
      name: "AWS Certified Solutions Architect – Professional",
      tier: "Professional",
      color: "#f59e0b",
      startDate: "2027-09-20",
      targetDate: "2027-12-18",
      targetHours: 165,
      passingScore: 750,
      maxScore: 1000,
      questions: 75,
      timeMinutes: 180,
      feeUsd: 300,
      cloudtechDefault: { totalQuestions: 800, targetLaps: 3, url: "https://kws-cloud-tech.com/lessons/sap/", tip: "最大ボリュームの全800問！丸3ヶ月(90日)確保。1周目(48日・1日17問)→2周目(誤答中心26日)→3周目＆長文時間配分仕上げ(16日)で12/18(土)に決着。" },
      synergy: "2027年の集大成・最終ボス！SAA再取得直後の勢いに加え、AIP(GenAI)・DOP(自動化/運用)・SCS(セキュリティ25%)の全知識がSAP-C03の5ドメインに集約される。年末2週間を予備バッファ(再受験14日ルール対応)として確保。",
      domains: [
        {
          id: "sap-d1",
          name: "Domain 1: クラウド向けアーキテクチャ設計と実装",
          weight: 25,
          tasks: [
            "ハイブリッドネットワーク設計（Direct Connect・Transit Gateway・Cloud WAN・Route 53 Resolver）",
            "イベント駆動・マイクロサービス・コンテナ（ECS/EKS/VPC Lattice/Step Functions）",
            "GenAI統合パターン（Bedrock Knowledge Bases / Guardrails / SageMaker）※AIP-C01知識活用"
          ]
        },
        {
          id: "sap-d2",
          name: "Domain 2: セキュリティ・コンプライアンス・ガバナンス",
          weight: 25,
          tasks: [
            "大規模マルチアカウント統制（Organizations・Control Tower・SCP/RCP・IAM Identity Center）",
            "ゼロトラスト・Verified Access・KMS/CloudHSM・Security Hub/GuardDuty ※SCS-C03知識活用"
          ]
        },
        {
          id: "sap-d3",
          name: "Domain 3: 運用の優秀性と自動化",
          weight: 20,
          tasks: [
            "エンタープライズIaC（CloudFormation StackSets / CDK）・CI/CD・パッチ管理 ※DOP-C02知識活用",
            "オブザーバビリティ基盤（CloudWatch・X-Ray・OpenSearch）と自動修復設計"
          ]
        },
        {
          id: "sap-d4",
          name: "Domain 4: コスト最適化アーキテクチャ設計",
          weight: 15,
          tasks: [
            "組織全体のコスト配分・タグ戦略（Cost Explorer / Budgets / Anomaly Detection / CUR）",
            "大規模ワークロードの購入モデル・データ転送最適化・ストレージ階層化トレードオフ"
          ]
        },
        {
          id: "sap-d5",
          name: "Domain 5: レジリエンス・移行・事業継続性",
          weight: 15,
          tasks: [
            "大規模マイグレーション設計（7R戦略・MGN・DMS・DataSync・Snow Family・Migration Hub）",
            "レジリエンス検証（Resilience Hub・Fault Injection Service・Application Recovery Controller）",
            "長文問題の時間配分訓練（180分/75問 = 1問2.4分）と模擬試験750点以上安定達成"
          ]
        }
      ]
    }
  ]
};
