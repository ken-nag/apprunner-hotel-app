# Architecture Diagram and Details

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              AWS Cloud                                   │
│                                                                          │
│  ┌────────────────────────────────────────────────────────────────────┐ │
│  │                    VPC (10.0.0.0/16)                               │ │
│  │                                                                    │ │
│  │  ┌──────────────────────┐  ┌──────────────────────┐              │ │
│  │  │   Public Subnets     │  │   Private Subnets    │              │ │
│  │  │   (3 AZs)            │  │   (3 AZs)            │              │ │
│  │  │                      │  │                      │              │ │
│  │  │  ┌────────────────┐  │  │  ┌────────────────┐ │              │ │
│  │  │  │  10.0.0.0/24   │  │  │  │  10.0.3.0/24   │ │              │ │
│  │  │  │      AZ-1      │  │  │  │      AZ-1      │ │              │ │
│  │  │  │                │  │  │  │                │ │              │ │
│  │  │  │  ┌──────────┐  │  │  │  │  ┌──────────┐ │ │              │ │
│  │  │  │  │   NAT    │  │  │  │  │  │   RDS    │ │ │              │ │
│  │  │  │  │ Gateway  │  │  │  │  │  │ Instance │ │ │              │ │
│  │  │  │  └──────────┘  │  │  │  │  └──────────┘ │ │              │ │
│  │  │  └────────────────┘  │  │  └────────────────┘ │              │ │
│  │  │                      │  │                      │              │ │
│  │  │  ┌────────────────┐  │  │  ┌────────────────┐ │              │ │
│  │  │  │  10.0.1.0/24   │  │  │  │  10.0.4.0/24   │ │              │ │
│  │  │  │      AZ-2      │  │  │  │      AZ-2      │ │              │ │
│  │  │  └────────────────┘  │  │  └────────────────┘ │              │ │
│  │  │                      │  │                      │              │ │
│  │  │  ┌────────────────┐  │  │  ┌────────────────┐ │              │ │
│  │  │  │  10.0.2.0/24   │  │  │  │  10.0.5.0/24   │ │              │ │
│  │  │  │      AZ-3      │  │  │  │      AZ-3      │ │              │ │
│  │  │  └────────────────┘  │  │  └────────────────┘ │              │ │
│  │  │          │           │  │          ▲          │              │ │
│  │  └──────────┼───────────┘  └──────────┼──────────┘              │ │
│  │             │                         │                         │ │
│  │             │                         │                         │ │
│  │      ┌──────▼──────┐          ┌──────┴──────────┐              │ │
│  │      │  Internet   │          │ VPC Connector   │              │ │
│  │      │  Gateway    │          │                 │              │ │
│  │      └─────────────┘          └─────────────────┘              │ │
│  │                                        ▲                        │ │
│  └────────────────────────────────────────┼─────────────────────────┘ │
│                                           │                           │
│  ┌────────────────────────────────────────┼─────────────────────────┐ │
│  │                     App Runner Service  │                        │ │
│  │                                         │                        │ │
│  │  ┌───────────────────────────────────────────────────────────┐  │ │
│  │  │          Hotel App Container (Fargate Tasks)              │  │ │
│  │  │                                                            │  │ │
│  │  │  ┌──────────────┐  ┌──────────────┐  ┌─────────────────┐ │  │ │
│  │  │  │  IAM Role    │  │  Secrets     │  │  CloudWatch     │ │  │ │
│  │  │  │  (Instance)  │  │  Manager     │  │  Logs           │ │  │ │
│  │  │  └──────────────┘  └──────────────┘  └─────────────────┘ │  │ │
│  │  └───────────────────────────────────────────────────────────┘  │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │                    Supporting Services                          │ │
│  │                                                                 │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌───────────────────┐   │ │
│  │  │  Secrets     │  │  SSM Param   │  │  IAM Roles        │   │ │
│  │  │  Manager     │  │  Store       │  │  - ECR Access     │   │ │
│  │  │  - DB Creds  │  │  - Hotel     │  │  - Instance Role  │   │ │
│  │  │  - Rotation  │  │    Name      │  │                   │   │ │
│  │  └──────────────┘  └──────────────┘  └───────────────────┘   │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

## Network Flow Diagram

```
┌──────────┐
│ Internet │
│  Users   │
└────┬─────┘
     │
     ▼
┌─────────────────────┐
│  App Runner Service │
│  (Public Endpoint)  │
└─────────┬───────────┘
          │
          │ VPC Connector
          ▼
┌─────────────────────────────────────┐
│         Private Subnets             │
│  ┌─────────────────────────────┐   │
│  │  Security Group (Service)   │   │
│  │  - Allow All Egress         │   │
│  └──────────┬──────────────────┘   │
│             │                       │
│             │ Port 3306             │
│             ▼                       │
│  ┌─────────────────────────────┐   │
│  │  Security Group (RDS)       │   │
│  │  - Allow from Service SG    │   │
│  └──────────┬──────────────────┘   │
│             │                       │
│             ▼                       │
│  ┌─────────────────────────────┐   │
│  │  RDS Aurora MySQL Cluster   │   │
│  │  - Port 3306                │   │
│  │  - Storage Encrypted        │   │
│  │  - Multi-AZ                 │   │
│  └─────────────────────────────┘   │
└─────────────────────────────────────┘
```

## Data Flow

```
1. User Request
   ┌─────────┐
   │  User   │
   └────┬────┘
        │ HTTPS
        ▼
   ┌──────────────────┐
   │  App Runner      │ (Public HTTPS endpoint)
   │  Service         │
   └────┬─────────────┘
        │
        
2. Database Credentials Retrieval
   ┌────┴─────────────────┐
   │  Secrets Manager     │ (GetSecretValue)
   │  DB Credentials      │
   └────┬─────────────────┘
        │
        
3. Database Connection
   ┌────┴─────────────────┐
   │  VPC Connector       │ (Private network access)
   └────┬─────────────────┘
        │
        ▼
   ┌──────────────────────┐
   │  RDS Aurora          │ (MySQL 3306)
   │  hoteldb             │
   └──────────────────────┘
        │
        
4. Application Response
   ┌────┴─────────────────┐
   │  Process & Render    │
   │  Hotel Data          │
   └────┬─────────────────┘
        │ HTTPS
        ▼
   ┌──────────────────────┐
   │  User Browser        │
   └──────────────────────┘
```

## Security Layers

```
┌─────────────────────────────────────────────────────────┐
│                     Security Layers                      │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  Layer 1: Network Isolation                             │
│  ┌────────────────────────────────────────────────────┐ │
│  │ • Private Subnets for RDS (no internet access)     │ │
│  │ • VPC Connector for controlled access              │ │
│  │ • NAT Gateway for egress only                      │ │
│  └────────────────────────────────────────────────────┘ │
│                                                          │
│  Layer 2: Security Groups                               │
│  ┌────────────────────────────────────────────────────┐ │
│  │ • App Runner SG: Allow all egress                  │ │
│  │ • RDS SG: Allow port 3306 from App Runner SG only  │ │
│  │ • No direct internet access to database            │ │
│  └────────────────────────────────────────────────────┘ │
│                                                          │
│  Layer 3: IAM Policies                                  │
│  ┌────────────────────────────────────────────────────┐ │
│  │ • Least privilege access                           │ │
│  │ • Secrets Manager read-only                        │ │
│  │ • CloudWatch Logs write-only                       │ │
│  │ • Service-specific principals                      │ │
│  └────────────────────────────────────────────────────┘ │
│                                                          │
│  Layer 4: Data Protection                               │
│  ┌────────────────────────────────────────────────────┐ │
│  │ • RDS storage encryption at rest                   │ │
│  │ • Secrets Manager encryption                       │ │
│  │ • TLS in transit (App Runner HTTPS)                │ │
│  │ • Automated secret rotation                        │ │
│  └────────────────────────────────────────────────────┘ │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

## Resource Dependencies

```
┌─────────────────┐
│   VPC           │
│  10.0.0.0/16    │
└────┬────────────┘
     │
     ├──────────────┬──────────────┬──────────────┐
     │              │              │              │
     ▼              ▼              ▼              ▼
┌─────────┐  ┌─────────┐  ┌─────────┐  ┌──────────────┐
│ Public  │  │ Public  │  │ Public  │  │  Internet    │
│Subnet-1 │  │Subnet-2 │  │Subnet-3 │  │  Gateway     │
└────┬────┘  └─────────┘  └─────────┘  └──────┬───────┘
     │                                          │
     │                                          │
     ▼                                          │
┌──────────┐                                    │
│   NAT    │◄───────────────────────────────────┘
│ Gateway  │
└────┬─────┘
     │
     ├──────────────┬──────────────┬──────────────┐
     │              │              │              │
     ▼              ▼              ▼              │
┌─────────┐  ┌─────────┐  ┌─────────┐            │
│ Private │  │ Private │  │ Private │            │
│Subnet-1 │  │Subnet-2 │  │Subnet-3 │            │
└────┬────┘  └────┬────┘  └────┬────┘            │
     │            │            │                 │
     └────────────┴────────────┴─────────┐       │
                                         │       │
                                         ▼       │
                                  ┌───────────┐  │
                                  │ Security  │  │
                                  │  Groups   │  │
                                  └─────┬─────┘  │
                                        │        │
                  ┌─────────────────────┼────────┘
                  │                     │
                  ▼                     ▼
           ┌─────────────┐      ┌──────────────┐
           │     RDS     │      │     VPC      │
           │   Aurora    │      │  Connector   │
           │   Cluster   │      └──────┬───────┘
           └──────┬──────┘             │
                  │                    │
                  │                    ▼
                  │             ┌──────────────┐
                  │             │  App Runner  │
                  │             │   Service    │
                  │             └──────────────┘
                  │
                  ▼
           ┌──────────────┐
           │   Secrets    │
           │   Manager    │
           └──────────────┘
```

## Component Details

### VPC (Virtual Private Cloud)
- **CIDR**: 10.0.0.0/16
- **Subnets**: 6 total (3 public + 3 private)
- **AZs**: 3 for high availability
- **DNS**: Enabled for hostname resolution

### Public Subnets
- **Purpose**: NAT Gateway placement
- **CIDR Blocks**: 
  - 10.0.0.0/24 (AZ-1)
  - 10.0.1.0/24 (AZ-2)
  - 10.0.2.0/24 (AZ-3)
- **Internet Access**: Direct via Internet Gateway
- **Route Table**: Routes 0.0.0.0/0 → Internet Gateway

### Private Subnets
- **Purpose**: RDS database instances
- **CIDR Blocks**: 
  - 10.0.3.0/24 (AZ-1)
  - 10.0.4.0/24 (AZ-2)
  - 10.0.5.0/24 (AZ-3)
- **Internet Access**: Egress only via NAT Gateway
- **Route Table**: Routes 0.0.0.0/0 → NAT Gateway

### NAT Gateway
- **Location**: Public Subnet 1 (AZ-1)
- **Purpose**: Outbound internet for private subnets
- **Elastic IP**: Automatically allocated
- **High Availability**: Single NAT (can be upgraded to 3)

### Security Groups

#### App Runner Service Security Group
- **Name**: AppRunnerHotelApp-Service-SG
- **Egress**: All traffic allowed (0.0.0.0/0)
- **Purpose**: Allow App Runner to reach RDS and internet

#### RDS Security Group
- **Name**: AppRunnerHotelApp-RDS-SG
- **Ingress**: Port 3306 from App Runner SG only
- **Egress**: All traffic allowed
- **Purpose**: Restrict database access

### RDS Aurora MySQL
- **Engine**: Aurora MySQL 5.7 compatible
- **Version**: 2.11.3
- **Instance Type**: db.t4g.medium
- **Storage**: Encrypted with AWS KMS
- **Networking**: Private subnets only
- **Port**: 3306
- **Database Name**: hoteldb
- **Backup**: Automated daily backups
- **Multi-AZ**: Enabled for HA

### Secrets Manager
- **Secret Name**: Auto-generated
- **Contents**: Database username and password
- **Rotation**: Every 30 days
- **Encryption**: AWS KMS
- **Attached To**: RDS cluster

### VPC Connector
- **Name**: AppRunnerHotelApp-RDS-Connector
- **Subnets**: All 3 private subnets
- **Security Group**: App Runner Service SG
- **Purpose**: Bridge App Runner to VPC

### IAM Roles

#### ECR Access Role
- **Name**: AppRunnerHotelAppECRAccessRole-{region}
- **Principal**: build.apprunner.amazonaws.com
- **Policy**: AWSAppRunnerServicePolicyForECRAccess
- **Purpose**: Pull container images

#### Instance Role
- **Name**: AppRunnerHotelAppRole-{region}
- **Principal**: tasks.apprunner.amazonaws.com
- **Permissions**:
  - VPC networking operations
  - CloudWatch Logs
  - EventBridge rules
  - Secrets Manager read
  - SSM Parameter read
  - X-Ray tracing

## Scaling and High Availability

```
Availability Zones Distribution:

AZ-1 (us-east-1a)          AZ-2 (us-east-1b)          AZ-3 (us-east-1c)
├─ Public Subnet           ├─ Public Subnet           ├─ Public Subnet
│  └─ NAT Gateway          │                          │
├─ Private Subnet          ├─ Private Subnet          ├─ Private Subnet
│  └─ RDS Instance (opt)   │  └─ RDS Instance (opt)   │  └─ RDS Instance (opt)

RDS Aurora Cluster:
- Primary instance in one AZ
- Automatic failover to another AZ if needed
- Read replicas can be added in other AZs

App Runner Service:
- Automatically scaled based on traffic
- Runs in AWS-managed infrastructure
- No AZ management required
```

## Monitoring and Observability

```
┌───────────────────────────────────────────────────────────┐
│              Monitoring & Observability                   │
├───────────────────────────────────────────────────────────┤
│                                                            │
│  CloudWatch Logs                                          │
│  ├─ App Runner Application Logs                           │
│  ├─ RDS Slow Query Logs                                   │
│  └─ Lambda Rotation Function Logs                         │
│                                                            │
│  CloudWatch Metrics                                       │
│  ├─ RDS Performance Metrics                               │
│  ├─ NAT Gateway Metrics                                   │
│  └─ App Runner Request Metrics                            │
│                                                            │
│  AWS X-Ray                                                │
│  └─ Distributed Tracing (if enabled)                      │
│                                                            │
│  VPC Flow Logs (optional)                                 │
│  └─ Network Traffic Analysis                              │
│                                                            │
└───────────────────────────────────────────────────────────┘
```

## Cost Breakdown

```
Monthly Cost Estimate (Development):

├─ RDS Aurora MySQL (db.t4g.medium)
│  └─ ~$60-80/month
│
├─ NAT Gateway
│  ├─ Per hour: $0.045 × 730 hours = ~$33/month
│  └─ Data transfer: $0.045/GB (variable)
│
├─ Secrets Manager
│  ├─ Secret storage: $0.40/month
│  └─ API calls: $0.05 per 10,000 calls
│
├─ VPC (no charge)
├─ Security Groups (no charge)
├─ IAM Roles (no charge)
└─ App Runner (charged separately based on usage)

Total Base Infrastructure: ~$100-150/month
```

---

**For detailed deployment instructions, see [QUICKSTART.md](./QUICKSTART.md)**
