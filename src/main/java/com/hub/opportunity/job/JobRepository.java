package com.hub.opportunity.job;

import com.hub.opportunity.user.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface JobRepository extends JpaRepository<Job, Long> {
    List<Job> findByRecruiter(User recruiter);
    Optional<Job> findByIdAndRecruiter(Long id, User recruiter);

    @Query("select j from Job j join fetch j.recruiter order by j.createdAt desc")
    List<Job> findAllWithRecruiter();

    @Query("select j from Job j join fetch j.recruiter where j.id in :ids")
    List<Job> findAllWithRecruiterByIdIn(@Param("ids") List<Long> ids);
}
